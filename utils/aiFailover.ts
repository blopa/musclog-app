import { holdAiErrorNotices, notifyUserFacingAiError } from './aiErrorNotice';
import { AiCancelledError } from './aiErrors';
import type { CoachAIConfig, CoachAIProvider } from './coachAI';

export type FailoverCandidate = {
  provider: CoachAIProvider;
  build: () => Promise<CoachAIConfig>;
};

export type FailoverNeeds = { cloud?: boolean; vision?: boolean };

export type FailoverOptions<T> = FailoverNeeds & { isFailure?: (value: T) => boolean };

export type FailoverPlan = {
  candidates: readonly FailoverCandidate[];
  failure?: { error: unknown; hasStreamed: boolean };
};

const usedListeners = new Set<(from: CoachAIProvider, to: CoachAIProvider) => void>();

export function recordProviderFailure(
  config: CoachAIConfig,
  error: unknown,
  hasStreamed: boolean
): void {
  if (config.failover) {
    config.failover.failure = { error, hasStreamed };
  }
}

export function onFailoverUsed(
  listener: (from: CoachAIProvider, to: CoachAIProvider) => void
): () => void {
  usedListeners.add(listener);

  return () => {
    usedListeners.delete(listener);
  };
}

async function nextConfig(
  remaining: FailoverCandidate[],
  plan: FailoverPlan,
  needs: FailoverNeeds
): Promise<CoachAIConfig | null> {
  while (remaining.length > 0) {
    const candidate = remaining.shift() as FailoverCandidate;
    if (candidate.provider === 'on-device' && needs.cloud) {
      continue;
    }

    try {
      const config = await candidate.build();
      if (!(needs.vision && config.provider === 'on-device' && config.vision !== true)) {
        return { ...config, failover: plan };
      }
    } catch {
      continue;
    }
  }

  return null;
}

function clearFailure(plan: FailoverPlan): void {
  plan.failure = undefined;
}

function settle<T>(outcome: { value: T } | { error: unknown }): T {
  if ('error' in outcome) {
    throw outcome.error;
  }

  return outcome.value;
}

export async function runWithFailover<T>(
  config: CoachAIConfig,
  job: (config: CoachAIConfig) => Promise<T>,
  needs: FailoverOptions<T> = {}
): Promise<T> {
  const plan = config.failover;
  if (!plan || plan.candidates.length === 0) {
    return job(config);
  }

  const remaining = [...plan.candidates];
  let current = config;

  while (true) {
    clearFailure(plan);
    const hasNext = remaining.length > 0;
    const release = hasNext ? holdAiErrorNotices() : () => {};

    let outcome: { value: T } | { error: unknown };
    try {
      outcome = { value: await job(current) };
    } catch (error) {
      outcome = { error };
    } finally {
      release();
    }

    const failure = plan.failure;
    const failed =
      failure !== undefined &&
      ('error' in outcome ||
        outcome.value === null ||
        outcome.value === undefined ||
        needs.isFailure?.(outcome.value) === true);
    if (!failed || !hasNext) {
      return settle(outcome);
    }

    const next =
      failure.hasStreamed ||
      failure.error instanceof AiCancelledError ||
      current.signal?.aborted === true
        ? null
        : await nextConfig(remaining, plan, needs);
    if (!next) {
      notifyUserFacingAiError(failure.error);

      return settle(outcome);
    }

    usedListeners.forEach((listener) => listener(current.provider, next.provider));
    current = next;
  }
}

export function withFailover<Rest extends unknown[], Result>(
  job: (config: CoachAIConfig, ...rest: Rest) => Promise<Result>,
  needs: FailoverOptions<Result> = {}
): (config: CoachAIConfig, ...rest: Rest) => Promise<Result> {
  return (config, ...rest) => runWithFailover(config, (active) => job(active, ...rest), needs);
}
