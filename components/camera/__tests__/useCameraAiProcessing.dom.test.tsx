import { act, renderHook } from '@testing-library/react';

import { AiService } from '@/services/AiService';

import { useCameraAiProcessing } from '../useCameraAiProcessing';

jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
jest.mock('@/services/AiService', () => ({ AiService: { getAiConfig: jest.fn() } }));
jest.mock('@/utils/coachAI', () => ({ reportAiError: jest.fn() }));
jest.mock('@/utils/aiErrors', () => ({ describeAiError: jest.fn(() => null) }));

beforeEach(() => {
  jest.mocked(AiService.getAiConfig).mockResolvedValue({} as never);
  jest.spyOn(console, 'log').mockImplementation(() => {});
});

afterEach(() => {
  jest.restoreAllMocks();
});

async function startedRequest() {
  let signal: AbortSignal | undefined;
  const hook = renderHook(({ isHostOpen }) => useCameraAiProcessing(isHostOpen), {
    initialProps: { isHostOpen: true },
  });
  await act(async () => {
    void hook.result.current.run({
      timerName: 'test',
      logLabel: 'test',
      task: (context) => {
        signal = context.signal;

        return new Promise<null>(() => {});
      },
    });
  });

  return { hook, aborted: () => signal?.aborted };
}

test('a request keeps running while its host stays open', async () => {
  const { hook, aborted } = await startedRequest();
  await act(async () => hook.rerender({ isHostOpen: true }));

  expect(aborted()).toBe(false);
  expect(hook.result.current.isBusy()).toBe(true);
});

test('closing the host abandons the request and frees the next one', async () => {
  const { hook, aborted } = await startedRequest();
  await act(async () => hook.rerender({ isHostOpen: false }));

  expect(aborted()).toBe(true);
  expect(hook.result.current.isBusy()).toBe(false);
});

test('unmounting abandons the request', async () => {
  const { hook, aborted } = await startedRequest();
  hook.unmount();

  expect(aborted()).toBe(true);
});
