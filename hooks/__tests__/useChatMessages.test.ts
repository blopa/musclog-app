/**
 * @jest-environment jsdom
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, renderHook, waitFor } from '@testing-library/react';

import { CHAT_INTENTION_KEY } from '@/constants/chat';
import { NutritionService } from '@/database/services/NutritionService';
import { useChatMessages } from '@/hooks/useChatMessages';
import {
  emitCoachReplyEvent,
  setActiveCoachReplyId,
  setCoachReplySnapshot,
} from '@/services/coachReplyStore';
import {
  cancelCoachReply,
  consumeRestoredComposerText,
  persistCoachReply,
  startCoachReply,
} from '@/services/coachReplyStream';
import { logTrackedMeal } from '@/services/trackedMealLogging';
import type { TrackMealResponse } from '@/utils/coachNutritionTypes';
import { buildWorkoutCompletedSummaryForLLM } from '@/utils/workoutAI';

const mockGetMessagesByContext = jest.fn();
const mockSaveMessage = jest.fn();
const mockGetAiConfig = jest.fn();

const mockIntuitiveEating = { value: false };
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
jest.mock('@/lang/lang', () => ({
  __esModule: true,
  DEFAULT_LANG: 'en-US',
  default: { language: 'en-US', resolvedLanguage: 'en-US', t: (key: string) => key },
}));
jest.mock('react-native-gifted-chat', () => ({}));
jest.mock('expo-crypto', () => ({ randomUUID: () => 'uuid' }));
jest.mock('@/hooks/useEnergyUnit', () => ({
  useEnergyUnit: () => ({
    formatEnergyWithUnit: (kcal: number) => `${kcal} kcal`,
  }),
}));
jest.mock('@/hooks/useConfettiTrigger', () => ({
  useConfettiTrigger: () => ({ triggerConfetti: jest.fn(), showConfetti: false }),
}));
jest.mock('@/context/ConfettiInteractionsContext', () => ({ ConfettiActivity: {} }));
jest.mock('@/database/models', () => ({}));
jest.mock('@/database/models/ChatMessage', () => ({
  __esModule: true,
  default: class ChatMessage {},
  isImagePayload: () => false,
  isLegacyTrackMealPayload: () => false,
  isMealPlanPayload: (payload: { type?: string }) => payload?.type === 'mealPlan',
  isTrackMealPayload: () => false,
  isWorkoutCompletedPayload: (payload: { type?: string }) => payload?.type === 'workoutCompleted',
  isWorkoutPlanPayload: (payload: { type?: string }) => payload?.type === 'workoutPlan',
}));
jest.mock('@/database/services/ChatService', () => ({
  ChatService: {
    getMessagesByContext: (...args: unknown[]) => mockGetMessagesByContext(...args),
    saveMessage: (...args: unknown[]) => mockSaveMessage(...args),
    deleteMessage: jest.fn().mockResolvedValue(undefined),
    deleteMessagesByContext: jest.fn().mockResolvedValue(undefined),
    updateMessagePayload: jest.fn().mockResolvedValue(undefined),
  },
}));
jest.mock('@/database/services/NutritionGoalService', () => ({ NutritionGoalService: {} }));
jest.mock('@/database/services/NutritionService', () => ({
  NutritionService: { normalizeAiMealIngredients: jest.fn() },
}));
jest.mock('@/database/services/NutritionTargetService', () => ({ NutritionTargetService: {} }));
jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: {
    get: jest.fn(async (setting: { type: string; defaultValue: unknown }) =>
      setting.type === 'intuitive_eating_mode' ? mockIntuitiveEating.value : setting.defaultValue
    ),
  },
}));
jest.mock('@/database/services/UserMetricService', () => ({ UserMetricService: {} }));
jest.mock('@/database/services/UserService', () => ({ UserService: {} }));
jest.mock('@/services/AiService', () => {
  const service = { getAiConfig: (...args: unknown[]) => mockGetAiConfig(...args) };
  return { __esModule: true, default: service, AiService: service };
});
jest.mock('@/services/coachReplyStream', () => ({
  cancelCoachReply: jest.fn().mockResolvedValue(undefined),
  consumeRestoredComposerText: jest.fn(),
  persistCoachReply: jest.fn(),
  startCoachReply: jest.fn(),
}));
jest.mock('@/services/trackedMealLogging', () => ({
  logTrackedMeal: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('@/utils/coachAI', () => {
  class AiCreditsError extends Error {}
  return {
    AiCreditsError,
    isAiCreditsError: (error: unknown) => error instanceof AiCreditsError,
    reportAiError: jest.fn(),
  };
});
jest.mock('@/utils/coachFeatures', () => ({
  generateMealPlan: jest.fn(),
  generateWorkoutPlan: jest.fn(),
}));
jest.mock('@/utils/coachMealEstimate', () => ({ trackMeal: jest.fn() }));
jest.mock('@/utils/file', () => ({
  saveBase64ImageToFile: jest.fn().mockResolvedValue('meal.jpg'),
}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('@/utils/nutritionAI', () => ({
  prepareMealPlan: jest.fn(),
  saveMealPlan: jest.fn(),
  summarizeMealPlanMeal: jest.fn(),
}));
jest.mock('@/utils/nutritionCalculator', () => ({
  calculateNutritionPlan: jest.fn(),
  eatingPhaseToWeightGoal: jest.fn(),
}));
jest.mock('@/utils/workoutAI', () => ({
  buildWorkoutCompletedSummaryForLLM: jest.fn().mockResolvedValue('{"session":"full JSON"}'),
  prepareWorkoutPlan: jest.fn(),
  saveWorkoutPlan: jest.fn(),
}));

const mockCancelCoachReply = cancelCoachReply as jest.Mock;
const mockConsumeRestored = consumeRestoredComposerText as jest.Mock;
const mockLogTrackedMeal = logTrackedMeal as jest.Mock;
const mockBuildWorkoutSummary = buildWorkoutCompletedSummaryForLLM as jest.Mock;
const mockStartCoachReply = startCoachReply as jest.Mock;

const record = (id: string, sender: 'user' | 'coach', message: string, createdAt = 1) => ({
  id,
  sender,
  message,
  createdAt,
  context: 'general',
  payloadJson: undefined,
  summarizedMessage: undefined,
});

async function loaded(context: 'general' | 'exercise' | 'nutrition' = 'general') {
  const hook = renderHook(() => useChatMessages(context));
  await waitFor(() => expect(hook.result.current.isLoading).toBe(false));
  return hook;
}

describe('useChatMessages with the reply service', () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    await AsyncStorage.clear();
    mockGetMessagesByContext.mockResolvedValue([]);
    mockConsumeRestored.mockResolvedValue(null);
    setCoachReplySnapshot(null);
    setActiveCoachReplyId(null);
  });
  afterEach(() => jest.restoreAllMocks());

  describe('switching conversation', () => {
    it('reports loading from the first render of the new context and loads no older page for it', async () => {
      mockGetMessagesByContext.mockResolvedValue(
        Array.from({ length: 31 }, (_, index) => record(`g${index}`, 'user', `message ${index}`))
      );
      const renders: { context: string; isLoading: boolean }[] = [];
      const hook = renderHook(
        ({ context }: { context: 'general' | 'nutrition' }) => {
          const result = useChatMessages(context);
          renders.push({ context, isLoading: result.isLoading });
          return result;
        },
        { initialProps: { context: 'general' as 'general' | 'nutrition' } }
      );
      await waitFor(() => expect(hook.result.current.isLoading).toBe(false));
      expect(hook.result.current.hasMore).toBe(true);
      const before = renders.length;
      mockGetMessagesByContext.mockClear();

      hook.rerender({ context: 'nutrition' });

      const firstForNutrition = renders
        .slice(before)
        .find((render) => render.context === 'nutrition');
      expect(firstForNutrition?.isLoading).toBe(true);

      await act(async () => {
        await hook.result.current.loadMore();
      });
      expect(mockGetMessagesByContext).not.toHaveBeenCalledWith('nutrition', expect.anything(), 30);

      await waitFor(() => expect(hook.result.current.isLoading).toBe(false));
    });
  });

  describe('the reply being written', () => {
    it('shows its text as a draft message, and only in the conversation it belongs to', async () => {
      const general = await loaded('general');
      const nutrition = await loaded('nutrition');

      act(() =>
        setCoachReplySnapshot({
          jobId: 'j1',
          context: 'general',
          text: 'Squats are',
          startedAt: 1000,
        })
      );

      expect(general.result.current.streamingMessage).toMatchObject({
        _id: 'streaming-reply',
        text: 'Squats are',
        user: { _id: 2 },
      });
      expect(general.result.current.isSending).toBe(true);
      expect(nutrition.result.current.streamingMessage).toBeNull();
      expect(nutrition.result.current.isSending).toBe(false);
    });

    it('is still waiting, with no draft, until the first words arrive', async () => {
      const { result } = await loaded();

      act(() =>
        setCoachReplySnapshot({ jobId: 'j1', context: 'general', text: '', startedAt: 1000 })
      );

      expect(result.current.streamingMessage).toBeNull();
      expect(result.current.isSending).toBe(true);
    });

    it('picks up a reply that is already under way when the chat opens', async () => {
      act(() =>
        setCoachReplySnapshot({
          jobId: 'j1',
          context: 'general',
          text: 'Already part-way',
          startedAt: 1000,
        })
      );

      const { result } = await loaded();

      expect(result.current.streamingMessage?.text).toBe('Already part-way');
    });
  });

  describe('when the reply is saved', () => {
    it('adds the saved message once, and the draft is gone', async () => {
      const { result } = await loaded();
      const saved = record('c1', 'coach', 'Here is my answer', 2000);
      act(() =>
        setCoachReplySnapshot({ jobId: 'j1', context: 'general', text: 'Here is', startedAt: 1 })
      );

      act(() => {
        emitCoachReplyEvent({
          type: 'saved',
          context: 'general',
          record: saved as never,
          viewed: true,
          consumedIntention: false,
        });
        emitCoachReplyEvent({
          type: 'saved',
          context: 'general',
          record: saved as never,
          viewed: true,
          consumedIntention: false,
        });
        setCoachReplySnapshot(null);
      });

      expect(result.current.messages.map((message) => message._id)).toEqual(['c1']);
      expect(result.current.streamingMessage).toBeNull();
      expect(result.current.isSending).toBe(false);
    });

    it('ignores a reply saved for another conversation', async () => {
      const { result } = await loaded('general');

      act(() =>
        emitCoachReplyEvent({
          type: 'saved',
          context: 'nutrition',
          record: record('c1', 'coach', 'critique') as never,
          viewed: false,
          consumedIntention: false,
        })
      );

      expect(result.current.messages).toHaveLength(0);
    });

    it('adds the seeded request of a feedback reply once, when it is sent', async () => {
      const { result } = await loaded('general');
      const seeded = record('u1', 'user', 'What do you think of my meal?', 1000);

      act(() => {
        emitCoachReplyEvent({ type: 'sent', context: 'general', record: seeded as never });
        emitCoachReplyEvent({ type: 'sent', context: 'general', record: seeded as never });
      });

      expect(result.current.messages.map((message) => message._id)).toEqual(['u1']);
    });

    it('ignores a seeded request sent to another conversation', async () => {
      const { result } = await loaded('general');

      act(() =>
        emitCoachReplyEvent({
          type: 'sent',
          context: 'nutrition',
          record: record('u1', 'user', 'What do you think of my meal?', 1000) as never,
        })
      );

      expect(result.current.messages).toHaveLength(0);
    });

    it('disarms the intention the reply used up', async () => {
      await AsyncStorage.setItem(CHAT_INTENTION_KEY, 'NUTRITION_CHECK');
      const { result } = await loaded('nutrition');
      expect(result.current.pendingIntention).toBe('NUTRITION_CHECK');

      act(() =>
        emitCoachReplyEvent({
          type: 'saved',
          context: 'nutrition',
          record: record('c1', 'coach', 'insight') as never,
          viewed: true,
          consumedIntention: true,
        })
      );

      expect(result.current.pendingIntention).toBeNull();
    });
  });

  describe('when the reply fails', () => {
    it('takes the sent message back, restores its text and says what went wrong', async () => {
      mockGetMessagesByContext.mockResolvedValue([record('u1', 'user', 'what should I eat?')]);
      const { result } = await loaded();
      expect(result.current.messages).toHaveLength(1);

      act(() =>
        emitCoachReplyEvent({
          type: 'failed',
          context: 'general',
          kind: 'chat',
          userRecordId: 'u1',
          restoredText: 'what should I eat?',
          error: new Error('boom'),
          fallbackMessage: 'coach.errors.generalError',
        })
      );

      expect(result.current.messages).toHaveLength(0);
      expect(result.current.failedMessageText).toBe('what should I eat?');
      expect(result.current.ephemeralErrorAsMessage?.text).toBe('coach.errors.generalError');
      expect(mockConsumeRestored).toHaveBeenCalledWith('general');
    });

    it('shows the credits message, with the way to Settings, when the credits ran out', async () => {
      const { AiCreditsError } = jest.requireMock('@/utils/coachAI');
      const { result } = await loaded();

      act(() =>
        emitCoachReplyEvent({
          type: 'failed',
          context: 'general',
          kind: 'chat',
          error: new AiCreditsError('quota'),
          fallbackMessage: 'coach.errors.generalError',
        })
      );

      expect(result.current.isCreditsError).toBe(true);
      expect(result.current.ephemeralErrorAsMessage?.text).toBe('coach.errors.creditsExhausted');
    });

    it('shows the failure of a reply that has no message of its own (a critique)', async () => {
      const { result } = await loaded('nutrition');

      act(() =>
        emitCoachReplyEvent({
          type: 'failed',
          context: 'nutrition',
          kind: 'diaryCritique',
          error: null,
          fallbackMessage: 'coach.errors.feedbackFailed',
        })
      );

      expect(result.current.failedMessageText).toBeNull();
      expect(result.current.ephemeralErrorAsMessage?.text).toBe('coach.errors.feedbackFailed');
    });
  });

  describe('the composer after a reply that failed while nobody was looking', () => {
    it('is filled with the message that was sent', async () => {
      mockConsumeRestored.mockResolvedValue('what should I eat?');

      const { result } = await loaded();

      expect(mockConsumeRestored).toHaveBeenCalledWith('general');
      expect(result.current.failedMessageText).toBe('what should I eat?');
    });
  });

  describe('sending', () => {
    beforeEach(() => {
      mockGetAiConfig.mockResolvedValue({ provider: 'openai', model: 'm', apiKey: 'k' });
      mockSaveMessage.mockImplementation(async (params: { message: string }) =>
        record('u-new', 'user', params.message, 3000)
      );
    });

    it('hands a chat message to the reply service and returns without waiting for the reply', async () => {
      mockStartCoachReply.mockReturnValue(new Promise(() => {}));
      const { result } = await loaded();

      await act(async () => {
        await result.current.sendMessage('how many sets?');
      });

      expect(mockStartCoachReply).toHaveBeenCalledWith(
        expect.objectContaining({
          kind: 'chat',
          context: 'general',
          text: 'how many sets?',
          userRecord: expect.objectContaining({ id: 'u-new' }),
          history: [],
        })
      );
      expect(result.current.messages.map((message) => message._id)).toEqual(['u-new']);
      expect(result.current.isSending).toBe(false);
    });

    describe('a finished-workout card in the history', () => {
      const card = {
        ...record('card', 'user', 'Workout done', 1000),
        payloadJson: JSON.stringify({
          type: 'workoutCompleted',
          workoutLogId: 'w1',
          workoutName: 'Leg Day',
          duration: '45m',
          volume: '5,000 kg',
          personalRecords: 1,
        }),
      };

      const sentHistory = async () => {
        mockStartCoachReply.mockReturnValue(new Promise(() => {}));
        mockGetMessagesByContext.mockResolvedValue([card]);
        const { result } = await loaded();

        await act(async () => {
          await result.current.sendMessage('how was it?');
        });

        return mockStartCoachReply.mock.calls[0][0].history as { content: string }[];
      };

      it('expands the newest card into the full session for a cloud model', async () => {
        const history = await sentHistory();

        expect(mockBuildWorkoutSummary).toHaveBeenCalledTimes(1);
        expect(history[0].content).toBe('{"session":"full JSON"}');
      });

      it('sends every card as one line to a small on-device model', async () => {
        mockGetAiConfig.mockResolvedValue({
          provider: 'on-device',
          engine: 'gguf',
          vision: false,
          language: 'en-US',
        });

        const history = await sentHistory();

        expect(mockBuildWorkoutSummary).not.toHaveBeenCalled();
        expect(history[0].content).toBe(
          'I completed the workout "Leg Day" (45m, 5,000 kg, 1 personal records).'
        );
      });
    });

    it('does not send while another reply is being written, and says so', async () => {
      setActiveCoachReplyId('other-job');
      const { result } = await loaded();

      await act(async () => {
        await result.current.sendMessage('how many sets?');
      });

      expect(mockSaveMessage).not.toHaveBeenCalled();
      expect(mockStartCoachReply).not.toHaveBeenCalled();
      expect(result.current.ephemeralErrorAsMessage?.text).toBe('coach.errors.replyInProgress');
    });

    it('starts an insight job for an armed Analyze Progress', async () => {
      await AsyncStorage.setItem(CHAT_INTENTION_KEY, 'ANALYZE_PROGRESS');
      mockStartCoachReply.mockReturnValue(new Promise(() => {}));
      const { result } = await loaded('exercise');

      await act(async () => {
        await result.current.sendMessage('how am I doing?');
      });

      expect(mockStartCoachReply).toHaveBeenCalledWith(
        expect.objectContaining({
          kind: 'analyzeProgress',
          context: 'exercise',
          text: 'how am I doing?',
          startDate: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
          endDate: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
        })
      );
    });

    it.each(['GENERATE_MY_WORKOUTS', 'GENERATE_MEAL_PLAN'])(
      'never asks AI on the phone for an armed %s',
      async (intention) => {
        const { generateMealPlan, generateWorkoutPlan } = jest.requireMock('@/utils/coachFeatures');
        mockGetAiConfig.mockResolvedValue({
          provider: 'on-device',
          engine: 'gguf',
          vision: false,
          language: 'en-US',
        });
        await AsyncStorage.setItem(CHAT_INTENTION_KEY, intention);
        const { result } = await loaded('exercise');

        await act(async () => {
          await result.current.sendMessage('three days a week');
        });

        expect(generateWorkoutPlan).not.toHaveBeenCalled();
        expect(generateMealPlan).not.toHaveBeenCalled();
        expect(mockStartCoachReply).not.toHaveBeenCalled();
        expect(result.current.ephemeralErrorAsMessage?.text).toBe(
          'coach.errors.featureRequiresCloudAi'
        );
        expect(result.current.failedMessageText).toBe('three days a week');
      }
    );

    it('does not persist a Track Meal photo when its estimate fails', async () => {
      await AsyncStorage.setItem(CHAT_INTENTION_KEY, 'TRACK_MEAL');
      const { trackMeal } = jest.requireMock('@/utils/coachMealEstimate');
      trackMeal.mockResolvedValue(null);
      const { result } = await loaded('nutrition');

      let returnedImage: string | null = null;
      await act(async () => {
        returnedImage = await result.current.sendMessage('Lunch', 'base64-photo');
      });

      expect(trackMeal).toHaveBeenCalledWith(
        expect.anything(),
        'Lunch',
        'base64-photo',
        expect.any(Function),
        { matchSaved: true }
      );
      expect(mockSaveMessage).not.toHaveBeenCalled();
      expect(result.current.messages).toHaveLength(0);
      expect(result.current.failedMessageText).toBe('Lunch');
      expect(returnedImage).toBe('base64-photo');
      expect(result.current.ephemeralErrorAsMessage?.text).toBe('coach.errors.trackMealFailed');
      expect(result.current.isSending).toBe(false);
    });

    it('adds the Track Meal photo to history only once its estimate is ready', async () => {
      await AsyncStorage.setItem(CHAT_INTENTION_KEY, 'TRACK_MEAL');
      const { trackMeal } = jest.requireMock('@/utils/coachMealEstimate');
      const estimate: TrackMealResponse = {
        meals: [
          {
            mealType: 'lunch',
            ingredients: [{ name: 'Rice', grams: 100, kcal: 130, protein: 3, carbs: 28, fat: 0 }],
          },
        ],
      };
      const { promise, resolve } = Promise.withResolvers<TrackMealResponse>();
      trackMeal.mockReturnValueOnce(promise);
      jest
        .mocked(NutritionService.normalizeAiMealIngredients)
        .mockResolvedValueOnce(estimate.meals[0].ingredients);
      mockSaveMessage.mockResolvedValueOnce(record('u1', 'user', 'Lunch'));
      jest
        .mocked(persistCoachReply)
        .mockResolvedValueOnce(record('c1', 'coach', 'Estimate ready') as never);

      const { result } = await loaded('nutrition');
      let send: Promise<void> | undefined;
      act(() => {
        send = result.current.sendMessage('Lunch', 'base64-photo');
      });
      await waitFor(() => expect(trackMeal).toHaveBeenCalled());
      expect(result.current.isSending).toBe(true);
      expect(mockSaveMessage).not.toHaveBeenCalled();
      expect(result.current.messages).toHaveLength(1);
      expect(result.current.messages[0]).toEqual(
        expect.objectContaining({
          text: 'Lunch',
          image: 'data:image/jpeg;base64,base64-photo',
        })
      );
      expect(String(result.current.messages[0]._id)).toMatch(/^draft-/);

      await act(async () => {
        resolve(estimate);
        await send;
      });

      expect(mockSaveMessage).toHaveBeenCalledTimes(1);
      expect(mockSaveMessage).toHaveBeenCalledWith(
        expect.objectContaining({
          payloadJson: JSON.stringify({ type: 'image', image: 'base64-photo' }),
        })
      );
      expect(result.current.messages.map((message) => message._id)).toEqual(['c1', 'u1']);
      expect(result.current.pendingIntention).toBeNull();
    });

    it('restores the Track Meal text and reports a thrown estimate error', async () => {
      await AsyncStorage.setItem(CHAT_INTENTION_KEY, 'TRACK_MEAL');
      const { trackMeal } = jest.requireMock('@/utils/coachMealEstimate');
      trackMeal.mockRejectedValue(new Error('analysis failed'));
      const { result } = await loaded('nutrition');

      let returnedImage: string | null = null;
      await act(async () => {
        returnedImage = await result.current.sendMessage('Dinner', 'base64-photo');
      });

      expect(mockSaveMessage).not.toHaveBeenCalled();
      expect(result.current.messages).toHaveLength(0);
      expect(result.current.failedMessageText).toBe('Dinner');
      expect(returnedImage).toBe('base64-photo');
      expect(result.current.ephemeralErrorAsMessage?.text).toBe('coach.errors.generalError');
      const { reportAiError } = jest.requireMock('@/utils/coachAI');
      expect(reportAiError).toHaveBeenCalledWith(expect.any(Error), 'useChatMessages.sendMessage');
    });
  });

  describe('clearHistory', () => {
    it('cancels any active coach reply stream for the cleared context', async () => {
      const { ChatService } = jest.requireMock('@/database/services/ChatService');
      const { result } = await loaded('nutrition');

      await act(async () => {
        await result.current.clearHistory();
      });

      expect(mockCancelCoachReply).toHaveBeenCalledWith('nutrition');
      expect(ChatService.deleteMessagesByContext).toHaveBeenCalledWith('nutrition');
    });
  });

  describe('markMealAsTracked', () => {
    const meal = {
      ingredients: [{ name: 'Rice', grams: 100, kcal: 130, protein: 3, carbs: 28, fat: 0 }],
      changedRows: [0],
      date: new Date('2026-01-01T12:00:00Z'),
      mealType: 'lunch' as const,
      mealName: 'Rice',
    };

    it('does not throw when payloadJson is malformed', async () => {
      const { ChatService } = jest.requireMock('@/database/services/ChatService');
      const malformed = { ...record('m1', 'coach', 'Meal'), payloadJson: '{bad json' };
      mockGetMessagesByContext.mockResolvedValue([malformed]);
      const { result } = await loaded('nutrition');

      await expect(
        act(async () => {
          await result.current.markMealAsTracked('m1', 0, meal);
        })
      ).resolves.toBeUndefined();

      expect(mockLogTrackedMeal).toHaveBeenCalledTimes(1);
      expect(mockLogTrackedMeal).toHaveBeenCalledWith({ ...meal, imageUrl: undefined });
      expect(ChatService.updateMessagePayload).not.toHaveBeenCalled();
    });
  });

  describe('saving a suggested plan', () => {
    const mealDraft = { description: '', meals: [] };
    const suggestion = (payload: object) => ({
      ...record('m1', 'coach', 'Here is a plan'),
      payloadJson: JSON.stringify(payload),
    });

    it('saves the reviewed meals and turns the message into a saved plan', async () => {
      const { ChatService } = jest.requireMock('@/database/services/ChatService');
      const { saveMealPlan } = jest.requireMock('@/utils/nutritionAI');
      saveMealPlan.mockResolvedValue([{ id: 'meal-1', name: 'Oats' }]);
      mockGetMessagesByContext.mockResolvedValue([
        suggestion({ type: 'mealPlan', mealIds: [], count: 1, draft: mealDraft }),
      ]);
      const { result } = await loaded('nutrition');
      expect(result.current.messages[0].mealPlan?.draft).toEqual(mealDraft);

      await act(async () => {
        await result.current.saveSuggestedMealPlan('m1', mealDraft);
      });

      const saved = {
        type: 'mealPlan',
        mealIds: ['meal-1'],
        count: 1,
        meals: [{ id: 'meal-1', name: 'Oats' }],
      };
      expect(saveMealPlan).toHaveBeenCalledWith(mealDraft);
      expect(ChatService.updateMessagePayload).toHaveBeenCalledWith('m1', JSON.stringify(saved));
      expect(result.current.messages[0].mealPlan).toEqual(saved);
    });

    it('keeps the draft when saving fails, so it can be tried again', async () => {
      const { ChatService } = jest.requireMock('@/database/services/ChatService');
      const { saveWorkoutPlan } = jest.requireMock('@/utils/workoutAI');
      ChatService.updateMessagePayload.mockClear();
      saveWorkoutPlan.mockRejectedValue(new Error('full'));
      const draft = { planTitle: 'Push' };
      mockGetMessagesByContext.mockResolvedValue([
        suggestion({ type: 'workoutPlan', templateIds: [], count: 1, draft }),
      ]);
      const { result } = await loaded('exercise');

      await act(async () => {
        await expect(
          result.current.saveSuggestedWorkoutPlan('m1', {
            planName: 'Push',
            description: '',
            templates: [],
          })
        ).rejects.toThrow('full');
      });

      expect(ChatService.updateMessagePayload).not.toHaveBeenCalled();
      expect(result.current.messages[0].workoutPlan?.draft).toEqual(draft);
    });
  });
});
