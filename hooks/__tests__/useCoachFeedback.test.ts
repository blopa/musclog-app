/**
 * @jest-environment jsdom
 */

import { act, renderHook } from '@testing-library/react';

import { SettingsService } from '@/database/services/SettingsService';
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
jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: { setCoachConversationContext: jest.fn() },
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
const request = {
  kind: 'workoutFeedback',
  workoutLogId: 'log-1',
  userRecord: { id: 'user-1' },
  history: [],
} as unknown as Parameters<ReturnType<typeof useCoachFeedback>['requestFeedback']>[0];

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(AiService.getAiConfig).mockResolvedValue(aiConfig as never);
  jest.mocked(isCoachReplyBusy).mockReturnValue(false);
  jest.mocked(startCoachFeedback).mockResolvedValue(undefined);
});

describe('useCoachFeedback', () => {
  it('returns false and starts nothing when no AI provider is configured', async () => {
    jest.mocked(AiService.getAiConfig).mockResolvedValue(null);
    const { result } = renderHook(() => useCoachFeedback());

    let started = true;
    await act(async () => {
      started = await result.current.requestFeedback(request);
    });

    expect(started).toBe(false);
    expect(startCoachFeedback).not.toHaveBeenCalled();
    expect(SettingsService.setCoachConversationContext).not.toHaveBeenCalled();
    expect(mockShowSnackbar).toHaveBeenCalledWith('error', 'ai.settings.notConfigured');
  });

  it('returns false and starts nothing while another reply is being written', async () => {
    jest.mocked(isCoachReplyBusy).mockReturnValue(true);
    const { result } = renderHook(() => useCoachFeedback());

    let started = true;
    await act(async () => {
      started = await result.current.requestFeedback(request);
    });

    expect(started).toBe(false);
    expect(startCoachFeedback).not.toHaveBeenCalled();
    expect(mockShowSnackbar).toHaveBeenCalledWith('error', 'coach.errors.replyInProgress');
  });

  it('sets the conversation context and starts the reply with its config and context', async () => {
    const { result } = renderHook(() => useCoachFeedback());

    let started = false;
    await act(async () => {
      started = await result.current.requestFeedback(request);
    });

    expect(started).toBe(true);
    expect(SettingsService.setCoachConversationContext).toHaveBeenCalledWith('exercise');
    expect(startCoachFeedback).toHaveBeenCalledWith({
      ...request,
      aiConfig,
      context: 'exercise',
    });
    expect(result.current.isRequesting).toBe(false);
  });

  it.each([
    ['mealCritique', {}, 'nutrition'],
    ['dayCritique', {}, 'nutrition'],
    ['periodReview', { areas: { training: true, nutrition: true } }, 'general'],
    ['periodReview', { areas: { training: true, nutrition: false } }, 'exercise'],
    ['periodReview', { areas: { training: false, nutrition: true } }, 'nutrition'],
  ])('files a %s request %o in the %s thread', async (kind, extras, context) => {
    const { result } = renderHook(() => useCoachFeedback());

    await act(async () => {
      await result.current.requestFeedback({ kind, ...extras } as never);
    });

    expect(SettingsService.setCoachConversationContext).toHaveBeenCalledWith(context);
  });

  it('returns false and reports the failure to the person when the seeded request cannot be saved', async () => {
    const failure = new Error('disk full');
    jest.mocked(startCoachFeedback).mockRejectedValue(failure);
    const { result } = renderHook(() => useCoachFeedback());

    let started = true;
    await act(async () => {
      started = await result.current.requestFeedback(request);
    });

    expect(started).toBe(false);
    expect(result.current.isRequesting).toBe(false);
    expect(mockHandleError).toHaveBeenCalledWith(
      failure,
      'coachFeedback.workoutFeedback',
      expect.objectContaining({ snackbarMessage: 'coach.errors.feedbackFailed' })
    );
  });

  it('reports a failure through handleError and returns false', async () => {
    const failure = new Error('db down');
    jest.mocked(AiService.getAiConfig).mockRejectedValue(failure);
    const { result } = renderHook(() => useCoachFeedback());

    let started = true;
    await act(async () => {
      started = await result.current.requestFeedback(request);
    });

    expect(started).toBe(false);
    expect(startCoachFeedback).not.toHaveBeenCalled();
    expect(mockHandleError).toHaveBeenCalledWith(
      failure,
      'coachFeedback.workoutFeedback',
      expect.objectContaining({ snackbarMessage: 'coach.errors.feedbackFailed' })
    );
  });
});
