import AsyncStorage from '@react-native-async-storage/async-storage';

import { CHAT_INTENTION_KEY } from '@/constants/chat';
import { SETTINGS } from '@/constants/settingDefinitions';
import { COACH_REPLY_JOURNAL, COACH_RESTORED_COMPOSER } from '@/constants/misc';
import type ChatMessage from '@/database/models/ChatMessage';
import {
  type CoachReplyEvent,
  getCoachReplySnapshot,
  isCoachReplyBusy,
  registerCoachReplyViewer,
  subscribeCoachReply,
  subscribeCoachReplyEvents,
} from '@/services/coachReplyStore';
import {
  cancelCoachReply,
  consumeRestoredComposerText,
  persistCoachReply,
  recoverInterruptedCoachReply,
  startCoachFeedback,
  startCoachReply,
} from '@/services/coachReplyStream';
import type { CoachFeedbackRequest } from '@/services/coachFeedback';
import type { CoachAIConfig, CoachStream } from '@/utils/coachAI';

const mockSendCoachMessage = jest.fn();
const mockGetNutritionInsights = jest.fn();
const mockGetRecentWorkoutsInsights = jest.fn();
const mockGetRecentWorkoutInsights = jest.fn();
const mockGetDiaryCritique = jest.fn();
const mockGetPeriodReview = jest.fn();
const mockSaveMessage = jest.fn();
const mockUpdateMessageSummary = jest.fn();
const mockDeleteMessage = jest.fn();
const review = (text: string) => ({ text, sources: [{ kind: 'profile' }] });
const mockGetMessagesByContext = jest.fn();
const mockCreatePrompt = jest.fn();
const mockCoachFeedbackQuestion = jest.fn();
const mockSetSetting = jest.fn();
const appState = { currentState: 'active' };
let appStateHandler: ((state: string) => void) | null = null;
let uuidCounter = 0;

jest.mock('react-native', () => ({
  AppState: {
    get currentState() {
      return appState.currentState;
    },
    addEventListener: jest.fn((_event: string, handler: (state: string) => void) => {
      appStateHandler = handler;
      return { remove: jest.fn() };
    }),
  },
}));
jest.mock('expo-crypto', () => ({ randomUUID: jest.fn(() => `job-${(uuidCounter += 1)}`) }));
jest.mock('@/services/coachFeedback', () => {
  const actual = jest.requireActual('@/services/coachFeedback');

  return {
    describeCoachFeedback: (request: CoachFeedbackRequest) => ({
      ...actual.describeCoachFeedback(request),
      question: () => mockCoachFeedbackQuestion(request),
    }),
  };
});
jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: {
    set: (...args: unknown[]) => mockSetSetting(...args),
  },
}));
jest.mock('@/database/services/WorkoutService', () => ({ WorkoutService: {} }));
jest.mock('@/lang/lang', () => ({ __esModule: true, default: { t: (key: string) => key } }));
jest.mock('@/utils/coachAI', () => ({
  sendCoachMessage: (...args: unknown[]) => mockSendCoachMessage(...args),
  isOnDeviceConfig: (config: { provider: string }) => config.provider === 'on-device',
}));
jest.mock('@/utils/coachFeatures', () => ({
  getNutritionInsights: (...args: unknown[]) => mockGetNutritionInsights(...args),
  getRecentWorkoutsInsights: (...args: unknown[]) => mockGetRecentWorkoutsInsights(...args),
  getRecentWorkoutInsights: (...args: unknown[]) => mockGetRecentWorkoutInsights(...args),
  getDiaryCritique: (...args: unknown[]) => mockGetDiaryCritique(...args),
  getPeriodReview: (...args: unknown[]) => mockGetPeriodReview(...args),
}));
jest.mock('@/database/services/ChatService', () => ({
  ChatService: {
    saveMessage: (...args: unknown[]) => mockSaveMessage(...args),
    updateMessageSummary: (...args: unknown[]) => mockUpdateMessageSummary(...args),
    deleteMessage: (...args: unknown[]) => mockDeleteMessage(...args),
    getMessagesByContext: (...args: unknown[]) => mockGetMessagesByContext(...args),
  },
}));
jest.mock('@/database/services/AiCustomPromptService', () => ({
  AiCustomPromptService: { createPrompt: (...args: unknown[]) => mockCreatePrompt(...args) },
}));
jest.mock('@/utils/encryptedJsonStorage', () => {
  const storage = jest.requireActual(
    '@react-native-async-storage/async-storage/jest/async-storage-mock'
  );
  return {
    readEncryptedJson: async (key: string) => {
      const stored = await storage.getItem(key);
      return stored ? JSON.parse(stored) : null;
    },
    writeEncryptedJson: async (key: string, value: unknown) =>
      storage.setItem(key, JSON.stringify(value)),
  };
});

const config = { provider: 'openai', model: 'm', apiKey: 'k' } as CoachAIConfig;
const userRecord = { id: 'user-1' } as ChatMessage;
const coachRecord = (message: string) =>
  ({ id: `coach-${message}`, sender: 'coach', message, createdAt: Date.now() }) as ChatMessage;

const chatJob = (overrides: Record<string, unknown> = {}) =>
  ({
    kind: 'chat',
    aiConfig: config,
    context: 'general',
    text: 'hello coach',
    userRecord,
    history: [],
    ...overrides,
  }) as Parameters<typeof startCoachReply>[0];

function collectEvents() {
  const events: CoachReplyEvent[] = [];
  const unsubscribe = subscribeCoachReplyEvents((event) => events.push(event));
  return { events, unsubscribe };
}

async function finishReply() {
  for (let i = 0; i < 200 && isCoachReplyBusy(); i += 1) {
    await new Promise((resolve) => setImmediate(resolve));
  }
}

const seededRecord = { id: 'user-seeded', sender: 'user', message: 'seeded text' } as ChatMessage;
const seededSave = async (params: { sender: string; message: string }) =>
  params.sender === 'user' ? seededRecord : coachRecord(params.message);

const askCoach = (request: Parameters<typeof startCoachFeedback>[0]) =>
  startCoachFeedback(request, config);

const askAboutLunch = () =>
  askCoach({
    kind: 'diaryCritique',
    date: '2026-12-12',
    meal: { mealType: 'lunch', label: 'Lunch' },
  });

describe('coachReplyStream', () => {
  beforeEach(async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    jest.clearAllMocks();
    uuidCounter = 0;
    appState.currentState = 'active';
    appStateHandler = null;
    await AsyncStorage.clear();
    mockSaveMessage.mockImplementation(async (params: { message: string }) =>
      coachRecord(params.message)
    );
    mockDeleteMessage.mockResolvedValue(undefined);
    mockGetMessagesByContext.mockResolvedValue([]);
    mockCoachFeedbackQuestion.mockResolvedValue('seeded text');
  });
  afterEach(() => jest.restoreAllMocks());

  describe('a streamed chat reply', () => {
    it('shows the text as it arrives, then saves the reply exactly as a non-streamed one is saved', async () => {
      mockSendCoachMessage.mockImplementation(
        async (_c: unknown, _h: unknown, _t: unknown, _x: unknown, stream: CoachStream) => {
          stream.onText('Hel');
          return {
            msg4User: 'Hello!',
            sumMsg: 'A greeting.',
            sumUserMsg: 'said hello',
            rememberMe: 'is polite',
          };
        }
      );
      const seen: (string | null)[] = [];
      const unsubscribeSnapshot = subscribeCoachReply(() =>
        seen.push(getCoachReplySnapshot()?.text ?? null)
      );
      const { events, unsubscribe } = collectEvents();

      await startCoachReply(chatJob());
      unsubscribeSnapshot();
      unsubscribe();

      expect(seen).toContain('Hel');
      expect(getCoachReplySnapshot()).toBeNull();
      expect(isCoachReplyBusy()).toBe(false);
      expect(mockUpdateMessageSummary).toHaveBeenCalledWith(userRecord, 'said hello');
      expect(mockCreatePrompt).toHaveBeenCalledWith(
        'coach.seeded.memoryTitle',
        'is polite',
        true,
        'general',
        'memory'
      );
      expect(mockSaveMessage).toHaveBeenCalledWith(
        expect.objectContaining({
          sender: 'coach',
          message: 'Hello!',
          summarizedMessage: 'A greeting.',
          context: 'general',
        })
      );
      expect(events).toEqual([
        expect.objectContaining({ type: 'saved', context: 'general', viewed: false }),
      ]);
      expect(await AsyncStorage.getItem(COACH_REPLY_JOURNAL)).toBeNull();
    });

    it('reports a reply as viewed when a chat for that conversation is on screen', async () => {
      mockSendCoachMessage.mockResolvedValue({ msg4User: 'Hi', sumMsg: 'Hi' });
      const { events, unsubscribe } = collectEvents();
      const unregister = registerCoachReplyViewer('general');

      await startCoachReply(chatJob());
      unregister();
      unsubscribe();

      expect(events[0]).toMatchObject({ type: 'saved', viewed: true });
    });

    it('says it is double-checking while a reviewed reply has no text yet', async () => {
      mockSendCoachMessage.mockImplementation(
        async (_c: unknown, _h: unknown, _t: unknown, _x: unknown, stream: CoachStream) => {
          stream.onPhase?.('reviewing');
          stream.onText('Checked.');
          stream.onPhase?.('reviewing');
          return { msg4User: 'Checked.', sumMsg: 'Checked.' };
        }
      );
      const seen: { text: string; phase?: string }[] = [];
      const unsubscribeSnapshot = subscribeCoachReply(() => {
        const snapshot = getCoachReplySnapshot();
        if (snapshot) {
          seen.push({ text: snapshot.text, phase: snapshot.phase });
        }
      });

      await startCoachReply(chatJob());
      unsubscribeSnapshot();

      expect(seen).toContainEqual({ text: '', phase: 'reviewing' });
      expect(seen.filter((entry) => entry.text !== '' && entry.phase)).toEqual([]);
    });

    it('writes one reply at a time', async () => {
      let finish: (value: unknown) => void = () => {};
      mockSendCoachMessage.mockReturnValue(new Promise((resolve) => (finish = resolve)));

      const first = startCoachReply(chatJob());
      expect(isCoachReplyBusy()).toBe(true);
      expect(() => startCoachReply(chatJob({ context: 'nutrition' }))).toThrow(/already/);

      finish({ msg4User: 'Done', sumMsg: 'Done' });
      await first;
      expect(isCoachReplyBusy()).toBe(false);
    });
  });

  describe('insights', () => {
    it('saves the text with a cut summary and uses up the armed intention', async () => {
      await AsyncStorage.setItem(CHAT_INTENTION_KEY, 'ANALYZE_PROGRESS');
      const longText = 'x'.repeat(500);
      mockGetRecentWorkoutsInsights.mockResolvedValue(longText);
      const { events, unsubscribe } = collectEvents();

      await startCoachReply({
        kind: 'analyzeProgress',
        aiConfig: config,
        context: 'exercise',
        text: 'how am I doing?',
        userRecord,
        startDate: '2026-01-01',
        endDate: '2026-01-07',
        recentConversation: [],
      });
      unsubscribe();

      expect(mockGetRecentWorkoutsInsights).toHaveBeenCalledWith(
        config,
        '2026-01-01',
        '2026-01-07',
        'how am I doing?',
        [],
        'exercise',
        expect.objectContaining({ onText: expect.any(Function) })
      );
      expect(mockSaveMessage).toHaveBeenCalledWith(
        expect.objectContaining({ message: longText, summarizedMessage: 'x'.repeat(200) })
      );
      expect(await AsyncStorage.getItem(CHAT_INTENTION_KEY)).toBeNull();
      expect(events[0]).toMatchObject({ type: 'saved', consumedIntention: true });
    });

    it('leaves the intention armed when the reply fails', async () => {
      await AsyncStorage.setItem(CHAT_INTENTION_KEY, 'NUTRITION_CHECK');
      mockGetNutritionInsights.mockResolvedValue(null);

      await startCoachReply({
        kind: 'nutritionCheck',
        aiConfig: config,
        context: 'nutrition',
        text: 'check',
        userRecord,
        startDate: '2026-01-01',
        endDate: '2026-01-07',
        recentConversation: [],
      });

      expect(await AsyncStorage.getItem(CHAT_INTENTION_KEY)).toBe('NUTRITION_CHECK');
    });
  });

  describe('a reply without a message of its own (critique, feedback)', () => {
    it('streams a critique into the nutrition conversation', async () => {
      mockGetDiaryCritique.mockResolvedValue(review('Good protein, low fiber.'));

      await askAboutLunch();
      await finishReply();

      expect(mockSaveMessage).toHaveBeenCalledWith(
        expect.objectContaining({ message: 'Good protein, low fiber.', context: 'nutrition' })
      );
      expect(mockUpdateMessageSummary).not.toHaveBeenCalled();
    });

    it('reports a failed critique and takes the seeded message back without restoring composer text', async () => {
      mockGetDiaryCritique.mockResolvedValue(null);
      mockSaveMessage.mockImplementation(seededSave);
      const { events, unsubscribe } = collectEvents();

      await askAboutLunch();
      await finishReply();
      unsubscribe();

      expect(mockDeleteMessage).toHaveBeenCalledWith('user-seeded');
      expect(events).toEqual([
        expect.objectContaining({ type: 'sent', record: seededRecord }),
        expect.objectContaining({
          type: 'failed',
          kind: 'diaryCritique',
          userRecordId: 'user-seeded',
          error: null,
          fallbackMessage: 'coach.errors.feedbackFailed',
        }),
      ]);
      expect(events[1]).not.toHaveProperty('restoredText', expect.anything());
      expect(await AsyncStorage.getItem(COACH_RESTORED_COMPOSER)).toBeNull();
    });
  });

  describe('the seeded request', () => {
    it('saves the request before the reply and announces it as sent', async () => {
      mockGetDiaryCritique.mockResolvedValue(review('Solid.'));
      mockSaveMessage.mockImplementation(seededSave);
      const { events, unsubscribe } = collectEvents();

      await askAboutLunch();
      await finishReply();
      unsubscribe();

      const requestIndex = mockSaveMessage.mock.calls.findIndex(
        ([params]) => params.sender === 'user'
      );
      const replyIndex = mockSaveMessage.mock.calls.findIndex(
        ([params]) => params.sender === 'coach'
      );
      expect(mockSaveMessage.mock.calls[requestIndex][0]).toEqual({
        sender: 'user',
        message: 'seeded text',
        context: 'nutrition',
      });
      expect(mockSaveMessage.mock.invocationCallOrder[requestIndex]).toBeLessThan(
        mockSaveMessage.mock.invocationCallOrder[replyIndex]
      );
      expect(events.map((event) => event.type)).toEqual(['sent', 'saved']);
      expect(events[0]).toMatchObject({ type: 'sent', context: 'nutrition', record: seededRecord });
    });

    it('removes the seeded message when a feedback reply throws, and restores no composer text', async () => {
      mockGetDiaryCritique.mockRejectedValue(new Error('boom'));
      mockSaveMessage.mockImplementation(seededSave);

      await askCoach({ kind: 'diaryCritique', date: '2026-11-10' });
      await finishReply();

      expect(mockDeleteMessage).toHaveBeenCalledWith('user-seeded');
      expect(await consumeRestoredComposerText('nutrition')).toBeNull();
    });

    it('releases the reply slot and rejects when the request cannot be saved', async () => {
      mockSaveMessage.mockRejectedValueOnce(new Error('disk full'));

      await expect(askAboutLunch()).rejects.toThrow('disk full');
      expect(isCoachReplyBusy()).toBe(false);
      expect(mockGetDiaryCritique).not.toHaveBeenCalled();

      await askAboutLunch();
      await finishReply();
      expect(mockGetDiaryCritique).toHaveBeenCalledTimes(1);
    });

    it('refuses a second feedback request while a reply is being written', async () => {
      let finish: (value: unknown) => void = () => {};
      mockGetDiaryCritique.mockReturnValue(new Promise((resolve) => (finish = resolve)));
      mockSaveMessage.mockImplementation(seededSave);

      const first = askAboutLunch();
      await first;
      expect(isCoachReplyBusy()).toBe(true);
      await expect(askAboutLunch()).rejects.toThrow(/already/);

      finish(review('Done.'));
      await finishReply();
      expect(isCoachReplyBusy()).toBe(false);
    });
  });

  describe('a reply that fails', () => {
    it('in the foreground takes the half-written reply and the message back', async () => {
      mockSendCoachMessage.mockImplementation(
        async (_c: unknown, _h: unknown, _t: unknown, _x: unknown, stream: CoachStream) => {
          stream.onText('Half of an ans');
          throw new Error('connection lost');
        }
      );
      const { events, unsubscribe } = collectEvents();

      await startCoachReply(chatJob());
      unsubscribe();

      expect(mockSaveMessage).not.toHaveBeenCalled();
      expect(mockDeleteMessage).toHaveBeenCalledWith('user-1');
      expect(events).toEqual([
        expect.objectContaining({
          type: 'failed',
          userRecordId: 'user-1',
          restoredText: 'hello coach',
          error: expect.objectContaining({ message: 'connection lost' }),
        }),
      ]);
      expect(await AsyncStorage.getItem(COACH_REPLY_JOURNAL)).toBeNull();
      expect(await consumeRestoredComposerText('general')).toBe('hello coach');
      expect(await consumeRestoredComposerText('general')).toBeNull();
    });

    it('keeps what arrived when the app is in the background, as it would after a kill', async () => {
      appState.currentState = 'background';
      mockSendCoachMessage.mockImplementation(
        async (_c: unknown, _h: unknown, _t: unknown, _x: unknown, stream: CoachStream) => {
          stream.onText('Squats are a great place to start');
          throw new Error('network suspended');
        }
      );
      const { events, unsubscribe } = collectEvents();

      await startCoachReply(chatJob());
      unsubscribe();

      expect(mockDeleteMessage).not.toHaveBeenCalled();
      expect(mockSaveMessage).toHaveBeenCalledWith(
        expect.objectContaining({
          message: 'Squats are a great place to start',
          summarizedMessage: 'Squats are a great place to start',
        })
      );
      expect(events[0]).toMatchObject({ type: 'saved' });
    });

    it('still takes everything back in the background when nothing had arrived', async () => {
      appState.currentState = 'background';
      mockSendCoachMessage.mockRejectedValue(new Error('network suspended'));

      await startCoachReply(chatJob());

      expect(mockSaveMessage).not.toHaveBeenCalled();
      expect(mockDeleteMessage).toHaveBeenCalledWith('user-1');
    });

    it('keeps another conversation’s restored text out of the way', async () => {
      mockSendCoachMessage.mockRejectedValue(new Error('boom'));
      await startCoachReply(chatJob({ context: 'nutrition' }));

      expect(await consumeRestoredComposerText('general')).toBeNull();
      expect(await consumeRestoredComposerText('nutrition')).toBe('hello coach');
    });
  });

  describe('the journal', () => {
    it('holds what has arrived while the reply is written, and is flushed when the app is backgrounded', async () => {
      let finish: (value: unknown) => void = () => {};
      let stream: CoachStream | null = null;
      mockSendCoachMessage.mockImplementation(
        (_c: unknown, _h: unknown, _t: unknown, _x: unknown, s: CoachStream) => {
          stream = s;
          return new Promise((resolve) => (finish = resolve));
        }
      );

      const done = startCoachReply(chatJob());
      await new Promise((resolve) => setImmediate(resolve));
      expect(JSON.parse((await AsyncStorage.getItem(COACH_REPLY_JOURNAL)) ?? 'null')).toMatchObject(
        {
          kind: 'chat',
          context: 'general',
          userRecordId: 'user-1',
          composerText: 'hello coach',
          text: '',
        }
      );

      stream!.onText('first words');
      stream!.onText('first words, then more');
      appStateHandler?.('background');
      await new Promise((resolve) => setImmediate(resolve));
      expect(JSON.parse((await AsyncStorage.getItem(COACH_REPLY_JOURNAL)) ?? 'null').text).toBe(
        'first words, then more'
      );

      finish({ msg4User: 'done', sumMsg: 'done' });
      await done;
      expect(await AsyncStorage.getItem(COACH_REPLY_JOURNAL)).toBeNull();
    });
  });

  describe('recoverInterruptedCoachReply', () => {
    const journal = (overrides: Record<string, unknown> = {}) =>
      AsyncStorage.setItem(
        COACH_REPLY_JOURNAL,
        JSON.stringify({
          jobId: 'old',
          kind: 'chat',
          context: 'general',
          userRecordId: 'user-9',
          composerText: 'what should I eat?',
          text: 'You could start with',
          startedAt: 1000,
          ...overrides,
        })
      );

    it('keeps the text that had arrived as the coach’s reply', async () => {
      await journal();
      const { events, unsubscribe } = collectEvents();

      await recoverInterruptedCoachReply();
      unsubscribe();

      expect(mockSaveMessage).toHaveBeenCalledWith(
        expect.objectContaining({ message: 'You could start with', context: 'general' })
      );
      expect(mockDeleteMessage).not.toHaveBeenCalled();
      expect(events[0]).toMatchObject({ type: 'saved', viewed: false });
      expect(await AsyncStorage.getItem(COACH_REPLY_JOURNAL)).toBeNull();
    });

    it('does not save it twice when the app stopped after saving but before clearing', async () => {
      await journal();
      mockGetMessagesByContext.mockResolvedValue([
        { ...coachRecord('You could start with oats and eggs.'), createdAt: 2000 },
      ]);

      await recoverInterruptedCoachReply();

      expect(mockSaveMessage).not.toHaveBeenCalled();
      expect(await AsyncStorage.getItem(COACH_REPLY_JOURNAL)).toBeNull();
    });

    it('uses up the intention an interrupted insight had armed', async () => {
      await AsyncStorage.setItem(CHAT_INTENTION_KEY, 'NUTRITION_CHECK');
      await journal({ kind: 'nutritionCheck', context: 'nutrition' });

      await recoverInterruptedCoachReply();

      expect(await AsyncStorage.getItem(CHAT_INTENTION_KEY)).toBeNull();
    });

    it('takes the message back and keeps its text for the composer when nothing had arrived', async () => {
      await journal({ text: '   ' });

      await recoverInterruptedCoachReply();

      expect(mockSaveMessage).not.toHaveBeenCalled();
      expect(mockDeleteMessage).toHaveBeenCalledWith('user-9');
      expect(await consumeRestoredComposerText('general')).toBe('what should I eat?');
      expect(await AsyncStorage.getItem(COACH_REPLY_JOURNAL)).toBeNull();
    });

    it('only clears the journal for a reply that has no message of its own', async () => {
      await journal({
        kind: 'diaryCritique',
        context: 'nutrition',
        userRecordId: undefined,
        composerText: undefined,
        text: '',
      });

      await recoverInterruptedCoachReply();

      expect(mockSaveMessage).not.toHaveBeenCalled();
      expect(mockDeleteMessage).not.toHaveBeenCalled();
      expect(await AsyncStorage.getItem(COACH_RESTORED_COMPOSER)).toBeNull();
      expect(await AsyncStorage.getItem(COACH_REPLY_JOURNAL)).toBeNull();
    });

    it('discards a journal it cannot read', async () => {
      await AsyncStorage.setItem(COACH_REPLY_JOURNAL, '{"kind": "chat", "text": 12}');

      await recoverInterruptedCoachReply();

      expect(mockSaveMessage).not.toHaveBeenCalled();
      expect(await AsyncStorage.getItem(COACH_REPLY_JOURNAL)).toBeNull();
    });

    it('does nothing when there is no journal', async () => {
      await recoverInterruptedCoachReply();

      expect(mockSaveMessage).not.toHaveBeenCalled();
      expect(mockDeleteMessage).not.toHaveBeenCalled();
    });
  });

  describe('persistCoachReply', () => {
    it('saves the reply alone when there is nothing else to keep', async () => {
      await persistCoachReply({
        context: 'exercise',
        reply: { msg4User: 'Plan ready', sumMsg: 'Plan ready' },
        payloadJson: '{"type":"workoutPlan"}',
      });

      expect(mockUpdateMessageSummary).not.toHaveBeenCalled();
      expect(mockCreatePrompt).not.toHaveBeenCalled();
      expect(mockSaveMessage).toHaveBeenCalledWith({
        sender: 'coach',
        message: 'Plan ready',
        summarizedMessage: 'Plan ready',
        payloadJson: '{"type":"workoutPlan"}',
        context: 'exercise',
      });
    });

    it('keeps an explicit payload even when the reply carries a context report', async () => {
      await persistCoachReply({
        context: 'exercise',
        reply: {
          msg4User: 'Plan ready',
          sumMsg: 'Plan ready',
          contextReport: { sources: [{ kind: 'recentWorkouts', count: 4 }], onDevice: false },
        },
        payloadJson: '{"type":"workoutPlan"}',
      });

      expect(mockSaveMessage).toHaveBeenCalledWith(
        expect.objectContaining({ payloadJson: '{"type":"workoutPlan"}' })
      );
    });
  });

  describe('coach context payload', () => {
    const contextPayload = (call: unknown[]) =>
      JSON.parse((call[0] as { payloadJson: string }).payloadJson);

    it('saves the sources a chat reply was written from', async () => {
      mockSendCoachMessage.mockResolvedValue({
        msg4User: 'Keep going',
        sumMsg: 'Keep going',
        contextReport: { sources: [{ kind: 'recentWorkouts', count: 4 }], onDevice: false },
      });

      await startCoachReply(chatJob());

      expect(mockSaveMessage).toHaveBeenCalledTimes(1);
      expect(contextPayload(mockSaveMessage.mock.calls[0])).toEqual({
        type: 'coachContext',
        sources: [{ kind: 'recentWorkouts', count: 4 }],
        onDevice: false,
      });
    });

    it('saves a reply without a payload when it has no context report', async () => {
      mockSendCoachMessage.mockResolvedValue({ msg4User: 'Hi', sumMsg: 'Hi' });

      await startCoachReply(chatJob());

      expect(mockSaveMessage.mock.calls[0][0].payloadJson).toBeUndefined();
    });

    it('saves a reply without a payload when its context report has no sources', async () => {
      mockSendCoachMessage.mockResolvedValue({
        msg4User: 'Hi',
        sumMsg: 'Hi',
        contextReport: { sources: [], onDevice: true },
      });

      await startCoachReply(chatJob());

      expect(mockSaveMessage.mock.calls[0][0].payloadJson).toBeUndefined();
    });

    it('lists the profile, the food range and the body readings for a nutrition check', async () => {
      mockGetNutritionInsights.mockResolvedValue('Protein was steady.');

      await startCoachReply({
        kind: 'nutritionCheck',
        aiConfig: config,
        context: 'nutrition',
        text: 'check',
        userRecord,
        startDate: '2026-01-01',
        endDate: '2026-01-07',
        recentConversation: [],
      });

      expect(contextPayload(mockSaveMessage.mock.calls[0])).toMatchObject({
        type: 'coachContext',
        onDevice: false,
        sources: expect.arrayContaining([
          { kind: 'profile' },
          { kind: 'foodDays', from: '2026-01-01', to: '2026-01-07', days: null },
          { kind: 'body' },
        ]),
      });
    });
  });

  describe('cancelCoachReply', () => {
    it('prevents an in-flight reply for the cleared context from persisting or emitting events', async () => {
      let finish!: (value: unknown) => void;
      mockSendCoachMessage.mockReturnValue(new Promise((resolve) => (finish = resolve)));
      const { events, unsubscribe } = collectEvents();

      const running = startCoachReply(chatJob({ context: 'general' }));
      expect(isCoachReplyBusy()).toBe(true);

      await cancelCoachReply('general');

      expect(isCoachReplyBusy()).toBe(false);
      expect(getCoachReplySnapshot()).toBeNull();
      expect(await AsyncStorage.getItem(COACH_REPLY_JOURNAL)).toBeNull();

      finish({ msg4User: 'Late reply', sumMsg: 'Late reply' });
      await running;
      unsubscribe();

      expect(mockSaveMessage).not.toHaveBeenCalled();
      expect(events).toEqual([]);
    });

    it('leaves an active reply for a different context running', async () => {
      let finish!: (value: unknown) => void;
      mockSendCoachMessage.mockReturnValue(new Promise((resolve) => (finish = resolve)));

      const running = startCoachReply(chatJob({ context: 'nutrition' }));
      await cancelCoachReply('general');

      expect(isCoachReplyBusy()).toBe(true);

      finish({ msg4User: 'Still saved', sumMsg: 'Still saved' });
      await running;

      expect(mockSaveMessage).toHaveBeenCalledTimes(1);
    });
  });

  describe('feedback jobs', () => {
    it.each([
      ['a meal', { kind: 'diaryCritique', date: '2026-11-10' }, 'nutrition'],
      ['a workout', { kind: 'workoutFeedback', workoutLogId: 'log-1' }, 'exercise'],
      [
        'training and eating',
        { kind: 'periodReview', areas: { training: true, nutrition: true } },
        'general',
      ],
      [
        'training',
        { kind: 'periodReview', areas: { training: true, nutrition: false } },
        'exercise',
      ],
      [
        'eating',
        { kind: 'periodReview', areas: { training: false, nutrition: true } },
        'nutrition',
      ],
    ])('files a request about %s in its thread', async (_label, request, context) => {
      await askCoach(request as Parameters<typeof startCoachFeedback>[0]);
      await finishReply();

      expect(mockSetSetting).toHaveBeenCalledWith(SETTINGS.conversationContext, context);
      expect(mockSaveMessage).toHaveBeenCalledWith(
        expect.objectContaining({ sender: 'user', context })
      );
    });

    it('critiques one meal of the diary and names the meal as its context', async () => {
      mockGetDiaryCritique.mockResolvedValue({
        text: 'Good protein.',
        sources: [{ kind: 'profile' }, { kind: 'meal' }],
      });

      await askAboutLunch();
      await finishReply();

      expect(mockGetDiaryCritique).toHaveBeenCalledWith(
        config,
        '2026-12-12',
        { mealType: 'lunch', label: 'Lunch' },
        undefined,
        expect.any(Object)
      );
      const call = mockSaveMessage.mock.calls.find(([params]) => params.sender === 'coach');
      expect(JSON.parse((call?.[0] as { payloadJson: string }).payloadJson).sources).toEqual([
        { kind: 'profile' },
        { kind: 'meal' },
      ]);
    });

    const coachPayloadOf = () => {
      const call = mockSaveMessage.mock.calls.find(([params]) => params.sender === 'coach');
      return JSON.parse((call?.[0] as { payloadJson: string }).payloadJson);
    };

    it('critiques the whole day and saves the day as its context', async () => {
      mockGetDiaryCritique.mockResolvedValue({
        text: 'Solid day.',
        sources: [{ kind: 'profile' }, { kind: 'foodDay', day: '2026-11-10', itemized: true }],
      });

      await askCoach({
        kind: 'diaryCritique',
        date: '2026-11-10',
        userRemarks: 'Long shift',
      });
      await finishReply();

      expect(mockGetDiaryCritique).toHaveBeenCalledWith(
        config,
        '2026-11-10',
        undefined,
        'Long shift',
        expect.any(Object)
      );
      expect(mockSaveMessage).toHaveBeenCalledWith(
        expect.objectContaining({ message: 'Solid day.', context: 'nutrition' })
      );
      expect(coachPayloadOf()).toEqual({
        type: 'coachContext',
        sources: [{ kind: 'profile' }, { kind: 'foodDay', day: '2026-11-10', itemized: true }],
        onDevice: false,
      });
    });

    it('reviews a period and records the sources it was written from', async () => {
      mockGetPeriodReview.mockResolvedValue({
        text: 'Good stretch.',
        sources: [
          { kind: 'profile' },
          { kind: 'workoutDays', from: '2026-04-01', to: '2026-04-10' },
          { kind: 'foodDays', from: '2026-04-01', to: '2026-04-10', days: null },
          { kind: 'body' },
        ],
      });

      await askCoach({
        kind: 'periodReview',
        startDate: '2026-04-01',
        endDate: '2026-04-10',
        areas: { training: true, nutrition: true },
      });
      await finishReply();

      expect(mockGetPeriodReview).toHaveBeenCalledWith(
        config,
        '2026-04-01',
        '2026-04-10',
        { training: true, nutrition: true },
        'general',
        expect.any(Object)
      );
      expect(mockSaveMessage).toHaveBeenCalledWith(
        expect.objectContaining({ message: 'Good stretch.', context: 'general' })
      );
      expect(coachPayloadOf()).toEqual({
        type: 'coachContext',
        sources: [
          { kind: 'profile' },
          { kind: 'workoutDays', from: '2026-04-01', to: '2026-04-10' },
          { kind: 'foodDays', from: '2026-04-01', to: '2026-04-10', days: null },
          { kind: 'body' },
        ],
        onDevice: false,
      });
    });

    it('records the days the review covered, even when another provider wrote it', async () => {
      mockGetPeriodReview.mockResolvedValue({
        text: 'Short review.',
        sources: [
          { kind: 'profile' },
          { kind: 'workoutDays', from: '2026-04-04', to: '2026-04-10' },
        ],
      });

      await askCoach({
        kind: 'periodReview',
        startDate: '2026-03-01',
        endDate: '2026-04-10',
        areas: { training: true, nutrition: false },
      });
      await finishReply();

      expect(coachPayloadOf().sources).toEqual([
        { kind: 'profile' },
        { kind: 'workoutDays', from: '2026-04-04', to: '2026-04-10' },
      ]);
    });
  });
});
