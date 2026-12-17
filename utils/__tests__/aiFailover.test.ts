import { AiCancelledError, AiTimeoutError, OnDeviceUnavailableError } from '@/utils/aiErrors';
import { resetAiErrorNoticeCooldown } from '@/utils/aiErrorNotice';
import {
  onFailoverUsed,
  recordProviderFailure,
  runWithFailover,
  withFailover,
  type FailoverPlan,
} from '@/utils/aiFailover';
import type { CoachAIConfig } from '@/utils/coachAI';
import { showSnackbar } from '@/utils/snackbarService';
import { notifyUserFacingAiError } from '@/utils/aiErrorNotice';

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  default: { t: (key: string) => key },
}));

jest.mock('@/utils/snackbarService', () => ({
  showSnackbar: jest.fn(),
}));

const showSnackbarMock = showSnackbar as jest.Mock;

const buildOf = (provider: string, extra: Record<string, unknown> = {}) =>
  jest.fn(async () => ({ provider, model: `${provider}-model`, ...extra }));

const planWith = (
  ...candidates: { provider: string; build: () => Promise<unknown> }[]
): FailoverPlan => ({
  candidates: candidates as FailoverPlan['candidates'],
});

const configWith = (plan: FailoverPlan | undefined, provider = 'hosted', extra = {}) =>
  ({ provider, model: `${provider}-model`, failover: plan, ...extra }) as unknown as CoachAIConfig;

beforeEach(() => {
  jest.clearAllMocks();
  resetAiErrorNoticeCooldown();
});

describe('runWithFailover without a plan', () => {
  it('runs the job once and returns its value', async () => {
    const config = configWith(undefined);
    const job = jest.fn(async () => 'value');

    await expect(runWithFailover(config, job)).resolves.toBe('value');
    expect(job).toHaveBeenCalledTimes(1);
    expect(job).toHaveBeenCalledWith(config);
  });

  it('runs the job once when the plan has no candidates', async () => {
    const config = configWith(planWith());
    const job = jest.fn(async () => 'value');

    await expect(runWithFailover(config, job)).resolves.toBe('value');
    expect(job).toHaveBeenCalledTimes(1);
  });
});

describe('runWithFailover when the first attempt succeeds', () => {
  it('returns the value and never builds the next candidate', async () => {
    const build = buildOf('gemini');
    const config = configWith(planWith({ provider: 'gemini', build }));
    const job = jest.fn(async () => 'ok');

    await expect(runWithFailover(config, job)).resolves.toBe('ok');
    expect(build).not.toHaveBeenCalled();
    expect(job).toHaveBeenCalledTimes(1);
  });
});

describe('runWithFailover after a recorded failure', () => {
  it('reruns the job on the next candidate and returns its value', async () => {
    const plan = planWith({ provider: 'gemini', build: buildOf('gemini') });
    const config = configWith(plan);
    const job = jest.fn(async (active: CoachAIConfig) => {
      if (active.provider === 'hosted') {
        recordProviderFailure(active, new Error('x'), false);

        return null;
      }

      return 'fallback';
    });
    const used: [string, string][] = [];
    const unsubscribe = onFailoverUsed((from, to) => used.push([from, to]));

    await expect(runWithFailover(config, job)).resolves.toBe('fallback');
    unsubscribe();

    expect(job).toHaveBeenCalledTimes(2);
    const secondConfig = job.mock.calls[1][0];
    expect(secondConfig.provider).toBe('gemini');
    expect(secondConfig.failover).toBe(plan);
    expect(used).toEqual([['hosted', 'gemini']]);
  });

  it('falls back when the job throws after a failure was recorded', async () => {
    const config = configWith(planWith({ provider: 'openai', build: buildOf('openai') }));
    const job = jest.fn(async (active: CoachAIConfig) => {
      if (active.provider === 'hosted') {
        recordProviderFailure(active, new Error('boom'), false);
        throw new Error('boom');
      }

      return 'recovered';
    });

    await expect(runWithFailover(config, job)).resolves.toBe('recovered');
    expect(job).toHaveBeenCalledTimes(2);
  });

  it('does not fall back once the first attempt has streamed text', async () => {
    const build = buildOf('gemini');
    const config = configWith(planWith({ provider: 'gemini', build }));
    const job = jest.fn(async (active: CoachAIConfig) => {
      recordProviderFailure(active, new Error('cut'), true);

      return null;
    });

    await expect(runWithFailover(config, job)).resolves.toBeNull();
    expect(build).not.toHaveBeenCalled();
    expect(job).toHaveBeenCalledTimes(1);
  });

  it('rethrows the original error when the first attempt streamed and threw', async () => {
    const build = buildOf('gemini');
    const config = configWith(planWith({ provider: 'gemini', build }));
    const original = new Error('mid-stream');
    const job = jest.fn(async (active: CoachAIConfig) => {
      recordProviderFailure(active, original, true);
      throw original;
    });

    await expect(runWithFailover(config, job)).rejects.toBe(original);
    expect(build).not.toHaveBeenCalled();
  });

  it('does not fall back on a cancellation', async () => {
    const build = buildOf('gemini');
    const config = configWith(planWith({ provider: 'gemini', build }));
    const job = jest.fn(async (active: CoachAIConfig) => {
      recordProviderFailure(active, new AiCancelledError(), false);

      return null;
    });

    await expect(runWithFailover(config, job)).resolves.toBeNull();
    expect(build).not.toHaveBeenCalled();
    expect(job).toHaveBeenCalledTimes(1);
  });

  it('skips an on-device candidate when the call needs a cloud provider', async () => {
    const onDeviceBuild = buildOf('on-device');
    const geminiBuild = buildOf('gemini');
    const config = configWith(
      planWith(
        { provider: 'on-device', build: onDeviceBuild },
        { provider: 'gemini', build: geminiBuild }
      )
    );
    const job = jest.fn(async (active: CoachAIConfig) => {
      if (active.provider === 'hosted') {
        recordProviderFailure(active, new Error('x'), false);

        return null;
      }

      return 'cloud';
    });

    await expect(runWithFailover(config, job, { cloud: true })).resolves.toBe('cloud');
    expect(onDeviceBuild).not.toHaveBeenCalled();
    expect(job.mock.calls[1][0].provider).toBe('gemini');
  });

  it('skips an on-device candidate without vision when the call needs vision', async () => {
    const onDeviceBuild = jest.fn(async () => ({
      provider: 'on-device',
      model: 'small',
      vision: false,
    }));
    const geminiBuild = buildOf('gemini');
    const config = configWith(
      planWith(
        { provider: 'on-device', build: onDeviceBuild },
        { provider: 'gemini', build: geminiBuild }
      )
    );
    const job = jest.fn(async (active: CoachAIConfig) => {
      if (active.provider === 'hosted') {
        recordProviderFailure(active, new Error('x'), false);

        return null;
      }

      return 'vision';
    });

    await expect(runWithFailover(config, job, { vision: true })).resolves.toBe('vision');
    expect(onDeviceBuild).toHaveBeenCalledTimes(1);
    expect(job.mock.calls[1][0].provider).toBe('gemini');
  });

  it('accepts an on-device candidate with vision when the call needs vision', async () => {
    const config = configWith(
      planWith({
        provider: 'on-device',
        build: jest.fn(async () => ({ provider: 'on-device', model: 'big', vision: true })),
      })
    );
    const job = jest.fn(async (active: CoachAIConfig) => {
      if (active.provider === 'hosted') {
        recordProviderFailure(active, new Error('x'), false);

        return null;
      }

      return 'vision';
    });

    await expect(runWithFailover(config, job, { vision: true })).resolves.toBe('vision');
    expect(job.mock.calls[1][0].provider).toBe('on-device');
  });

  it('preserves per-request fields onto the fallback provider config', async () => {
    const controller = new AbortController();
    const config = configWith(
      planWith({ provider: 'gemini', build: buildOf('gemini') }),
      'hosted',
      {
        signal: controller.signal,
        timeoutMs: 4321,
        background: true,
        redactDump: true,
        language: 'es-ES',
      }
    );
    const job = jest.fn(async (active: CoachAIConfig) => {
      if (active.provider === 'hosted') {
        recordProviderFailure(active, new Error('x'), false);

        return null;
      }

      return 'ok';
    });

    await expect(runWithFailover(config, job)).resolves.toBe('ok');
    const secondConfig = job.mock.calls[1][0];
    expect(secondConfig).toMatchObject({
      provider: 'gemini',
      signal: controller.signal,
      timeoutMs: 4321,
      background: true,
      redactDump: true,
      language: 'es-ES',
    });
  });

  it('fails over when primary is on-device without vision and the call needs vision', async () => {
    const geminiBuild = buildOf('gemini');
    const config = configWith(planWith({ provider: 'gemini', build: geminiBuild }), 'on-device', {
      vision: false,
      redactDump: true,
    });
    const job = jest.fn(async (active: CoachAIConfig) => active.provider);

    await expect(runWithFailover(config, job, { vision: true })).resolves.toBe('gemini');
    expect(job).toHaveBeenCalledTimes(1);
    expect(job.mock.calls[0][0]).toMatchObject({ provider: 'gemini', redactDump: true });
  });

  it('fails over when primary is on-device and the call needs cloud', async () => {
    const geminiBuild = buildOf('gemini');
    const config = configWith(planWith({ provider: 'gemini', build: geminiBuild }), 'on-device');
    const job = jest.fn(async (active: CoachAIConfig) => active.provider);

    await expect(runWithFailover(config, job, { cloud: true })).resolves.toBe('gemini');
    expect(job).toHaveBeenCalledTimes(1);
    expect(job.mock.calls[0][0].provider).toBe('gemini');
  });

  it('fails over when the job throws OnDeviceUnavailableError directly', async () => {
    const geminiBuild = buildOf('gemini');
    const config = configWith(planWith({ provider: 'gemini', build: geminiBuild }), 'on-device', {
      vision: true,
    });
    const job = jest.fn(async (active: CoachAIConfig) => {
      if (active.provider === 'on-device') {
        throw new OnDeviceUnavailableError('photosUnsupported');
      }

      return 'cloud-vision';
    });

    await expect(runWithFailover(config, job, { vision: true })).resolves.toBe('cloud-vision');
    expect(job).toHaveBeenCalledTimes(2);
    expect(job.mock.calls[1][0].provider).toBe('gemini');
  });

  it('returns the last outcome null when every candidate fails', async () => {
    const config = configWith(planWith({ provider: 'gemini', build: buildOf('gemini') }));
    const job = jest.fn(async (active: CoachAIConfig) => {
      recordProviderFailure(active, new Error('nope'), false);

      return null;
    });

    await expect(runWithFailover(config, job)).resolves.toBeNull();
    expect(job).toHaveBeenCalledTimes(2);
  });

  it('rethrows the last error when every candidate throws', async () => {
    const config = configWith(planWith({ provider: 'gemini', build: buildOf('gemini') }));
    const last = new Error('last');
    const job = jest.fn(async (active: CoachAIConfig) => {
      recordProviderFailure(active, new Error('first'), false);
      if (active.provider === 'gemini') {
        throw last;
      }

      throw new Error('first');
    });

    await expect(runWithFailover(config, job)).rejects.toBe(last);
    expect(job).toHaveBeenCalledTimes(2);
  });

  it('does not rerun the job when a failure was recorded but a value was returned', async () => {
    const build = buildOf('gemini');
    const config = configWith(planWith({ provider: 'gemini', build }));
    const job = jest.fn(async (active: CoachAIConfig) => {
      recordProviderFailure(active, new Error('swallowed'), false);

      return 'partial';
    });

    await expect(runWithFailover(config, job)).resolves.toBe('partial');
    expect(job).toHaveBeenCalledTimes(1);
    expect(build).not.toHaveBeenCalled();
  });
});

describe('error notices during failover', () => {
  it('shows no notice for a held first attempt that falls back successfully', async () => {
    const config = configWith(planWith({ provider: 'gemini', build: buildOf('gemini') }));
    const job = jest.fn(async (active: CoachAIConfig) => {
      if (active.provider === 'hosted') {
        notifyUserFacingAiError(new AiTimeoutError());
        recordProviderFailure(active, new AiTimeoutError(), false);

        return null;
      }

      return 'ok';
    });

    await expect(runWithFailover(config, job)).resolves.toBe('ok');
    expect(showSnackbarMock).not.toHaveBeenCalled();
  });

  it('announces the original error once when no candidate can be built', async () => {
    const config = configWith(
      planWith({
        provider: 'gemini',
        build: jest.fn(async () => Promise.reject(new Error('no key'))),
      })
    );
    const job = jest.fn(async (active: CoachAIConfig) => {
      recordProviderFailure(active, new AiTimeoutError(), false);

      return null;
    });

    await expect(runWithFailover(config, job)).resolves.toBeNull();
    expect(showSnackbarMock).toHaveBeenCalledTimes(1);
    expect(showSnackbarMock).toHaveBeenCalledWith('error', 'errors.aiTimeout');
  });
});

describe('withFailover', () => {
  it('forwards the extra arguments to the job', async () => {
    const config = configWith(undefined);
    const job = jest.fn(
      async (_config: CoachAIConfig, name: string, count: number) => `${name}${count}`
    );
    const wrapped = withFailover(job);

    await expect(wrapped(config, 'a', 2)).resolves.toBe('a2');
    expect(job).toHaveBeenCalledWith(config, 'a', 2);
  });
});
