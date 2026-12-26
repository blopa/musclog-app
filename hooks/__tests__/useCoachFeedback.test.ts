/**
 * @jest-environment jsdom
 */

import { act, renderHook } from '@testing-library/react';

import { useCoachFeedback } from '@/hooks/useCoachFeedback';
import { AiService } from '@/services/AiService';
import { isCoachReplyBusy } from '@/services/coachReplyStore';
import { startCoachFeedback } from '@/services/coachReplyStream';

const mockShowSnackbar = jest.fn();
const mockHandleError = jest.fn();

jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
jest.mock('@/context/SnackbarContext', () => ({
  useSnackbar: () => ({ showSnackbar: mockShowSnackbar }),
}));
jest.mock('@/services/AiService', () => ({
  AiService: { getAiConfig: jest.fn() },
}));
jest.mock('@/services/coachReplyStore', () => ({ isCoachReplyBusy: jest.fn() }));
jest.mock('@/services/coachReplyStream', () => ({ startCoachFeedback: jest.fn() }));
jest.mock('@/utils/flushLoadingPaint', () => ({ flushLoadingPaint: jest.fn() }));
jest.mock('@/utils/handleError', () => ({
  handleError: (...args: unknown[]) => mockHandleError(...args),
}));

const aiConfig = { provider: 'openai', model: 'm', apiKey: 'k' };
const request = { kind: 'workoutFeedback', workoutLogId: 'log-1' } as const;
const showCoach = jest.fn();

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(AiService.getAiConfig).mockResolvedValue(aiConfig as never);
  jest.mocked(isCoachReplyBusy).mockReturnValue(false);
  jest.mocked(startCoachFeedback).mockResolvedValue(undefined);
});

async function ask() {
  const { result } = renderHook(() => useCoachFeedback(showCoach));
  await act(async () => {
    await result.current.askCoach(request);
  });

  return result;
}

describe('useCoachFeedback', () => {
  it('starts the reply with the configured AI and then shows the coach', async () => {
    const result = await ask();

    expect(startCoachFeedback).toHaveBeenCalledWith(request, aiConfig);
    expect(showCoach).toHaveBeenCalledTimes(1);
    expect(jest.mocked(startCoachFeedback).mock.invocationCallOrder[0]).toBeLessThan(
      showCoach.mock.invocationCallOrder[0]
    );
    expect(result.current.isRequesting).toBe(false);
  });

  it('starts nothing and says so when no AI provider is configured', async () => {
    jest.mocked(AiService.getAiConfig).mockResolvedValue(null);

    await ask();

    expect(startCoachFeedback).not.toHaveBeenCalled();
    expect(showCoach).not.toHaveBeenCalled();
    expect(mockShowSnackbar).toHaveBeenCalledWith('error', 'ai.settings.notConfigured');
  });

  it('starts nothing while another reply is being written', async () => {
    jest.mocked(isCoachReplyBusy).mockReturnValue(true);

    await ask();

    expect(startCoachFeedback).not.toHaveBeenCalled();
    expect(showCoach).not.toHaveBeenCalled();
    expect(mockShowSnackbar).toHaveBeenCalledWith('error', 'coach.errors.replyInProgress');
  });

  it.each([
    ['the AI setup cannot be read', () => jest.mocked(AiService.getAiConfig)],
    ['the request cannot be saved', () => jest.mocked(startCoachFeedback)],
  ])('reports the failure and keeps the coach closed when %s', async (_label, failing) => {
    const failure = new Error('disk full');
    failing().mockRejectedValue(failure);

    const result = await ask();

    expect(showCoach).not.toHaveBeenCalled();
    expect(result.current.isRequesting).toBe(false);
    expect(mockHandleError).toHaveBeenCalledWith(
      failure,
      'coachFeedback.workoutFeedback',
      expect.objectContaining({ snackbarMessage: 'coach.errors.feedbackFailed' })
    );
  });
});
