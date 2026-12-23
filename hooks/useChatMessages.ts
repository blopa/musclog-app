import AsyncStorage from '@react-native-async-storage/async-storage';
import { randomUUID } from 'expo-crypto';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { IMessage } from 'react-native-gifted-chat';

import { intentionNeedsCloudAi } from '@/components/coach/coachIntentions';
import {
  ANALYZE_PROGRESS,
  CHAT_INTENTION_KEY,
  type ChatIntention,
  GENERATE_MEAL_PLAN,
  GENERATE_MY_WORKOUTS,
  NUTRITION_CHECK,
  parseChatIntention,
  TRACK_MEAL,
} from '@/constants/chat';
import { ConfettiActivity } from '@/context/ConfettiInteractionsContext';
import { type MealType } from '@/database/models';
import ChatMessage, {
  type ChatMessagePayload,
  type ImagePayload,
  isImagePayload,
  isLegacyTrackMealPayload,
  isMealPlanPayload,
  isTrackMealPayload,
  isWorkoutCompletedPayload,
  isWorkoutPlanPayload,
  type MealPlanPayload,
  type TrackMealPayload,
  type WorkoutPlanPayload,
} from '@/database/models/ChatMessage';
import { ChatService } from '@/database/services/ChatService';
import {
  type IntentionFailure,
  type IntentionRun,
  runMealPlanIntention,
  runTrackMealIntention,
  runWorkoutPlanIntention,
} from '@/hooks/chatIntentionRunners';
import { useCoachReply } from '@/hooks/useCoachReply';
import { useConfettiTrigger } from '@/hooks/useConfettiTrigger';
import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import AiService from '@/services/AiService';
import {
  isCoachReplyBusy,
  registerCoachReplyViewer,
  subscribeCoachReplyEvents,
} from '@/services/coachReplyStore';
import {
  cancelCoachReply,
  consumeRestoredComposerText,
  persistCoachReply,
  startCoachReply,
} from '@/services/coachReplyStream';
import { logTrackedMeal } from '@/services/trackedMealLogging';
import { describeAiError } from '@/utils/aiErrors';
import {
  formatLocalCalendarDayIso,
  localCalendarDayDate,
  localCalendarDayPlusDays,
} from '@/utils/calendarDate';
import {
  AiCreditsError,
  type ChatHistoryEntry,
  isAiCreditsError,
  reportAiError,
  type TrackMealIngredient,
} from '@/utils/coachAI';
import {
  type CoachContextReport,
  parseCoachContextReport,
} from '@/utils/coachContext/contextSources';
import { HISTORY_WINDOW_TURNS, historyText } from '@/utils/coachHistory';
import { handleError } from '@/utils/handleError';
import { inBackground } from '@/utils/inBackground';
import type { MealEstimateProgressLine } from '@/utils/mealEstimateProgress';
import { type PreparedMealPlan, saveMealPlan } from '@/utils/nutritionAI';
import { providerPolicyFor } from '@/utils/providerPolicy';
import {
  buildWorkoutCompletedSummaryForLLM,
  type PreparedWorkoutPlan,
  saveWorkoutPlan,
} from '@/utils/workoutAI';

export interface ExtendedIMessage extends IMessage {
  contextReport?: CoachContextReport;
  showSettingsButton?: boolean;
  workout?: {
    title: string;
    duration: string;
    level: string;
    exerciseCount: number;
    calories: number;
  };
  workoutPlan?: Omit<WorkoutPlanPayload, 'type'>;
  mealPlan?: Omit<MealPlanPayload, 'type'>;
  workoutCompleted?: {
    workoutLogId: string;
    workoutName: string;
    volume: string;
    duration: string;
    personalRecords: number;
  };
  meal?: {
    messageId: string;
    meals: {
      mealType: 'breakfast' | 'lunch' | 'dinner' | 'snack';
      mealName?: string;
      calories: number;
      protein: number;
      carbs: number;
      fats: number;
      ingredients: TrackMealIngredient[];
      wasTracked: boolean;
    }[];
  };
}

const INITIAL_LIMIT = 10;
const BATCH_SIZE = 10;

const COACH_USER = { _id: 2 };
const NO_MESSAGES: ExtendedIMessage[] = [];

export function toGiftedMessage(record: ChatMessage): ExtendedIMessage {
  const isCoach = record.sender === 'coach';
  const msg: ExtendedIMessage = {
    _id: record.id,
    text: record.message,
    createdAt: new Date(record.createdAt),
    user: isCoach ? COACH_USER : { _id: 1 },
  };

  if (record.payloadJson) {
    try {
      const payload = JSON.parse(record.payloadJson) as ChatMessagePayload;
      if (payload.type === 'coachContext') {
        if (isCoach) {
          msg.contextReport = parseCoachContextReport(payload) ?? undefined;
        }
      } else if (isWorkoutCompletedPayload(payload)) {
        msg.workoutCompleted = {
          workoutLogId: payload.workoutLogId,
          workoutName: payload.workoutName,
          volume: payload.volume,
          duration: payload.duration,
          personalRecords: payload.personalRecords,
        };
      } else if (isWorkoutPlanPayload(payload)) {
        msg.workoutPlan = payload;
      } else if (isMealPlanPayload(payload)) {
        msg.mealPlan = payload;
      } else if (isImagePayload(payload)) {
        msg.image = payload.image.startsWith('data:')
          ? payload.image
          : `data:image/jpeg;base64,${payload.image}`;
      } else if (isTrackMealPayload(payload)) {
        const rawMeals = payload.meals;
        msg.meal = {
          messageId: record.id,
          meals: rawMeals.map((m) => {
            const ingredients: TrackMealIngredient[] = m.ingredients ?? [];
            return {
              mealType: m.mealType,
              mealName: m.mealName,
              calories: Math.round(ingredients.reduce((s, i) => s + i.kcal, 0)),
              protein: Math.round(ingredients.reduce((s, i) => s + i.protein, 0)),
              carbs: Math.round(ingredients.reduce((s, i) => s + i.carbs, 0)),
              fats: Math.round(ingredients.reduce((s, i) => s + i.fat, 0)),
              ingredients,
              wasTracked: m.was_tracked ?? false,
            };
          }),
        };
      } else if (isLegacyTrackMealPayload(payload)) {
        const ingredients: TrackMealIngredient[] = payload.ingredients ?? [];
        msg.meal = {
          messageId: record.id,
          meals: [
            {
              mealType: payload.mealType ?? 'snack',
              calories: Math.round(ingredients.reduce((s, i) => s + i.kcal, 0)),
              protein: Math.round(ingredients.reduce((s, i) => s + i.protein, 0)),
              carbs: Math.round(ingredients.reduce((s, i) => s + i.carbs, 0)),
              fats: Math.round(ingredients.reduce((s, i) => s + i.fat, 0)),
              ingredients,
              wasTracked: payload.was_tracked ?? false,
            },
          ],
        };
      }
    } catch {}
  }

  return msg;
}

export type UseChatMessagesResult = {
  messages: ExtendedIMessage[];
  pendingCoachMessage: ExtendedIMessage | null;
  streamingMessage: ExtendedIMessage | null;
  replyPhase: 'reviewing' | null;
  pendingIntention: ChatIntention | null;
  isLoading: boolean;
  isLoadingMore: boolean;
  isSending: boolean;
  trackMealProgress: MealEstimateProgressLine | null;
  hasMore: boolean;
  loadMore: () => Promise<void>;
  sendMessage: (text: string, base64Image?: string) => Promise<string | null>;
  clearHistory: (conversationContext?: 'general' | 'exercise' | 'nutrition') => Promise<void>;
  addPendingCoachMessage: (msg: ExtendedIMessage) => void;
  clearPendingCoachMessage: () => void;
  failedMessageText: string | null;
  clearFailedMessageText: () => void;
  ephemeralErrorAsMessage: ExtendedIMessage | null;
  isCreditsError: boolean;
  deleteMessage: (messageId: string | number) => Promise<void>;
  markMealAsTracked: (
    messageId: string,
    mealIndex: number,
    ingredients: TrackMealIngredient[],
    date: Date,
    logMealType: MealType,
    portionGrams: number,
    mealName?: string,
    consumedTime?: Date
  ) => Promise<void>;
  saveSuggestedWorkoutPlan: (messageId: string, plan: PreparedWorkoutPlan) => Promise<void>;
  saveSuggestedMealPlan: (messageId: string, plan: PreparedMealPlan) => Promise<void>;
  setIntention: (intention: ChatIntention) => Promise<void>;
  clearIntention: () => Promise<void>;
  showConfetti: boolean;
};

export function useChatMessages(
  conversationContext: 'general' | 'exercise' | 'nutrition' = 'general',
  initialIntention?: ChatIntention
): UseChatMessagesResult {
  const { t } = useTranslation();
  const { formatEnergyWithUnit } = useEnergyUnit();
  const { triggerConfetti, showConfetti } = useConfettiTrigger();
  const [messages, setMessages] = useState<ExtendedIMessage[]>([]);
  const [pendingCoachMessage, setPendingCoachMessage] = useState<ExtendedIMessage | null>(null);
  const [loadedContext, setLoadedContext] = useState<string | null>(null);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [trackMealProgress, setTrackMealProgress] = useState<MealEstimateProgressLine | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [currentOffset, setCurrentOffset] = useState(0);
  const [failedMessageText, setFailedMessageText] = useState<string | null>(null);
  const [ephemeralErrorMessage, setEphemeralErrorMessage] = useState<string | null>(null);
  const [ephemeralCreditsError, setEphemeralCreditsError] = useState(false);
  const [pendingIntention, setPendingIntention] = useState<ChatIntention | null>(null);
  const coachReply = useCoachReply();

  const requestedIntentionRef = useRef<ChatIntention | null>(initialIntention ?? null);
  const rawMessagesRef = useRef<ChatMessage[]>([]);
  const pendingCoachMessageRef = useRef<ExtendedIMessage | null>(null);
  const lastSendTimeRef = useRef<number>(0);
  const MIN_SEND_INTERVAL_MS = 1000;

  useEffect(() => {
    let cancelled = false;
    const doTask = async () => {
      const requestedIntention = requestedIntentionRef.current;
      requestedIntentionRef.current = null;

      try {
        const [storedIntention, fetched] = await Promise.all([
          requestedIntention
            ? AsyncStorage.setItem(CHAT_INTENTION_KEY, requestedIntention).then(
                () => requestedIntention
              )
            : AsyncStorage.getItem(CHAT_INTENTION_KEY).then(parseChatIntention),
          ChatService.getMessagesByContext(conversationContext, INITIAL_LIMIT + 1, 0),
        ]);
        if (cancelled) {
          return;
        }

        const records = fetched.slice(0, INITIAL_LIMIT);

        // records are DESC (newest first) — right for GiftedChat
        setPendingIntention(storedIntention);
        setMessages(records.map(toGiftedMessage));
        rawMessagesRef.current = [...records].reverse();
        setCurrentOffset(records.length);
        setHasMore(fetched.length > INITIAL_LIMIT);
        setLoadedContext(conversationContext);

        const restoredText = await consumeRestoredComposerText(conversationContext);
        if (!cancelled && restoredText !== null) {
          setFailedMessageText(restoredText);
        }
      } catch (err) {
        handleError(err, 'useChatMessages.loadMessages');
        console.error('[useChatMessages] initial load error:', err);
        if (!cancelled) {
          rawMessagesRef.current = [];
          setCurrentOffset(0);
          setHasMore(false);
        }
      } finally {
        if (!cancelled) {
          setLoadedContext(conversationContext);
        }
      }
    };

    inBackground(doTask(), 'useChatMessages.loadConversation');

    return () => {
      cancelled = true;
    };
  }, [conversationContext]);

  useEffect(() => registerCoachReplyViewer(conversationContext), [conversationContext]);

  useEffect(
    () =>
      subscribeCoachReplyEvents((event) => {
        if (event.context !== conversationContext) {
          return;
        }

        if (event.type === 'saved') {
          if (rawMessagesRef.current.some((record) => record.id === event.record.id)) {
            return;
          }

          rawMessagesRef.current = [...rawMessagesRef.current, event.record];
          setMessages((prev) => [toGiftedMessage(event.record), ...prev]);
          setCurrentOffset((prev) => prev + 1);
          if (event.consumedIntention) {
            setPendingIntention(null);
          }

          return;
        }

        const takenBack = event.userRecordId;
        if (takenBack) {
          rawMessagesRef.current = rawMessagesRef.current.filter(
            (record) => record.id !== takenBack
          );
          setMessages((prev) => prev.filter((message) => message._id !== takenBack));
          setCurrentOffset((prev) => Math.max(0, prev - 1));
        }

        if (event.restoredText !== undefined) {
          setFailedMessageText(event.restoredText);
          void consumeRestoredComposerText(conversationContext);
        }

        if (event.error instanceof AiCreditsError || isAiCreditsError(event.error)) {
          setEphemeralCreditsError(true);
          setEphemeralErrorMessage(t('coach.errors.creditsExhausted'));
        } else {
          const actionable = event.error ? describeAiError(event.error, t) : null;
          setEphemeralErrorMessage(actionable ?? event.fallbackMessage);
        }
      }),
    [conversationContext, t]
  );

  const loadMore = useCallback(async () => {
    if (isLoadingMore || !hasMore || loadedContext !== conversationContext) {
      return;
    }

    setIsLoadingMore(true);
    try {
      const olderRecords = await ChatService.getMessagesByContext(
        conversationContext,
        BATCH_SIZE,
        currentOffset
      );

      if (olderRecords.length === 0) {
        setHasMore(false);
        return;
      }

      rawMessagesRef.current = [...[...olderRecords].reverse(), ...rawMessagesRef.current];

      setMessages((prev) => [...prev, ...olderRecords.map(toGiftedMessage)]);

      const newOffset = currentOffset + olderRecords.length;
      setCurrentOffset(newOffset);

      if (olderRecords.length < BATCH_SIZE) {
        setHasMore(false);
      } else {
        const lookAhead = await ChatService.getMessagesByContext(conversationContext, 1, newOffset);
        setHasMore(lookAhead.length > 0);
      }
    } catch (err) {
      handleError(err, 'useChatMessages.loadMoreMessages');
      console.error('[useChatMessages] loadMore error:', err);
    } finally {
      setIsLoadingMore(false);
    }
  }, [isLoadingMore, hasMore, currentOffset, conversationContext, loadedContext]);

  const addPendingCoachMessage = useCallback((msg: ExtendedIMessage) => {
    pendingCoachMessageRef.current = msg;
    setPendingCoachMessage(msg);
  }, []);

  const clearPendingCoachMessage = useCallback(() => {
    pendingCoachMessageRef.current = null;
    setPendingCoachMessage(null);
  }, []);

  const clearFailedMessageText = useCallback(() => {
    setFailedMessageText(null);
  }, []);

  const deleteMessage = useCallback(
    async (messageId: string | number) => {
      const id = String(messageId);
      if (!messages.some((m) => String(m._id) === id)) {
        return;
      }

      await ChatService.deleteMessage(id);
      rawMessagesRef.current = rawMessagesRef.current.filter((r) => r.id !== id);
      setMessages((prev) => prev.filter((m) => String(m._id) !== id));
      setCurrentOffset((prev) => Math.max(0, prev - 1));
    },
    [messages]
  );

  const clearHistory = useCallback(
    async (contextToClear?: 'general' | 'exercise' | 'nutrition') => {
      const target = contextToClear ?? conversationContext;
      try {
        await cancelCoachReply(target);
        await ChatService.deleteMessagesByContext(target);

        const messageIdsToRemove = rawMessagesRef.current
          .filter((r) => r.context === target)
          .map((r) => r.id);

        rawMessagesRef.current = rawMessagesRef.current.filter((r) => r.context !== target);

        if (target === conversationContext) {
          setMessages((prev) => prev.filter((m) => !messageIdsToRemove.includes(String(m._id))));
          setCurrentOffset(0);
          setHasMore(false);
          setFailedMessageText(null);
          setEphemeralErrorMessage(null);
          setEphemeralCreditsError(false);
          pendingCoachMessageRef.current = null;
          setPendingCoachMessage(null);
        }

        if (pendingIntention) {
          await AsyncStorage.removeItem(CHAT_INTENTION_KEY);
          setPendingIntention(null);
        }
      } catch (err) {
        handleError(err, 'useChatMessages.clearHistory');
        console.error('[useChatMessages] clearHistory error:', err);
        throw err;
      }
    },
    [conversationContext, pendingIntention]
  );

  const discardUserMessage = useCallback(async (record: ChatMessage | null) => {
    if (!record) {
      return;
    }

    const recordId = record.id;
    await ChatService.deleteMessage(recordId).catch(() => {});
    rawMessagesRef.current = rawMessagesRef.current.filter((r) => r.id !== recordId);
    setMessages((prev) => prev.filter((m) => m._id !== recordId));
  }, []);

  const abandonSend = useCallback(
    async (record: ChatMessage | null, text: string, message: string) => {
      await discardUserMessage(record);
      setFailedMessageText(text.trim());
      setEphemeralErrorMessage(message);
    },
    [discardUserMessage]
  );

  const failureMessage = useCallback(
    (failure: IntentionFailure): string => {
      switch (failure) {
        case 'mealPlan':
          return t('coach.errors.mealPlanGenerationFailed');
        case 'workoutPlan':
          return t('coach.errors.workoutGenerationFailed');
        case 'trackMeal':
          return t('coach.errors.trackMealFailed');
      }
    },
    [t]
  );

  const sendMessage = useCallback(
    async (text: string, base64Image?: string): Promise<string | null> => {
      if ((!text.trim() && !base64Image) || isSending) {
        return null;
      }

      if (isCoachReplyBusy()) {
        setEphemeralErrorMessage(t('coach.errors.replyInProgress'));
        return null;
      }

      const now = Date.now();
      const timeSinceLastSend = now - lastSendTimeRef.current;
      if (timeSinceLastSend < MIN_SEND_INTERVAL_MS) {
        console.warn(
          `[useChatMessages] Rate limit: ${MIN_SEND_INTERVAL_MS - timeSinceLastSend}ms remaining`
        );
        setEphemeralErrorMessage(t('coach.errors.rateLimited'));
        return null;
      }

      lastSendTimeRef.current = now;

      setEphemeralErrorMessage(null);
      setEphemeralCreditsError(false);
      clearFailedMessageText();
      setIsSending(true);
      let userRecord: ChatMessage | null = null;
      let draftId: string | null = null;
      let completed = false;
      let returnedImage: string | null = null;
      const attempt = async () => {
        try {
          const pendingIntention = await AsyncStorage.getItem(CHAT_INTENTION_KEY);

          if (pendingCoachMessageRef.current) {
            pendingCoachMessageRef.current = null;
            setPendingCoachMessage(null);
          }

          const deferredTrackMealMessage = pendingIntention === TRACK_MEAL && !!base64Image;

          draftId = deferredTrackMealMessage ? `draft-${randomUUID()}` : null;
          const shownDraftId = draftId;
          if (shownDraftId && base64Image) {
            setMessages((prev) => [
              {
                _id: shownDraftId,
                text: text.trim() || t('coach.imageSent'),
                createdAt: new Date(),
                user: { _id: 1 },
                image: base64Image.startsWith('data:')
                  ? base64Image
                  : `data:image/jpeg;base64,${base64Image}`,
              },
              ...prev,
            ]);
          }

          const imagePayload: ImagePayload | undefined = base64Image
            ? { type: 'image', image: base64Image }
            : undefined;
          const saveUserMessage = async () => {
            const savedRecord = await ChatService.saveMessage({
              sender: 'user',
              message: text.trim() || (base64Image ? t('coach.imageSent') : ''),
              context: conversationContext,
              payloadJson: imagePayload ? JSON.stringify(imagePayload) : undefined,
            });
            rawMessagesRef.current = [...rawMessagesRef.current, savedRecord];
            setMessages((prev) => [
              toGiftedMessage(savedRecord),
              ...prev.filter((m) => m._id !== shownDraftId),
            ]);
            setCurrentOffset((prev) => prev + 1);

            return savedRecord;
          };

          if (!deferredTrackMealMessage) {
            userRecord = await saveUserMessage();
          }

          const aiConfig = await AiService.getAiConfig();

          if (!aiConfig) {
            console.warn('[useChatMessages] No AI provider configured');
            await abandonSend(userRecord, text, t('coach.errors.aiNotConfigured'));
            return;
          }

          const armed = parseChatIntention(pendingIntention);
          if (armed && intentionNeedsCloudAi(armed, aiConfig.provider)) {
            await abandonSend(userRecord, text, t('coach.errors.featureRequiresCloudAi'));
            return;
          }

          const contextFilteredHistory = rawMessagesRef.current.filter(
            (record) => record.context === conversationContext
          );

          const slicedHistory = contextFilteredHistory.slice(-HISTORY_WINDOW_TURNS);
          const historyWithoutCurrentMessage = slicedHistory.slice(0, -1);

          const parsePayload = (record: ChatMessage): ChatMessagePayload | null => {
            if (!record.payloadJson) {
              return null;
            }

            try {
              return JSON.parse(record.payloadJson) as ChatMessagePayload;
            } catch {
              return null;
            }
          };

          const newestWorkoutCardIndex = providerPolicyFor(aiConfig).compactWorkoutCards
            ? -1
            : historyWithoutCurrentMessage.reduce((found, record, index) => {
                const payload = parsePayload(record);
                return payload && isWorkoutCompletedPayload(payload) && payload.workoutLogId
                  ? index
                  : found;
              }, -1);

          const buildHistoryEntry = async (
            record: ChatMessage,
            index: number
          ): Promise<ChatHistoryEntry> => {
            const at = record.createdAt;
            const payload = parsePayload(record);
            if (payload && isWorkoutCompletedPayload(payload) && payload.workoutLogId) {
              if (index === newestWorkoutCardIndex) {
                return {
                  role: 'user',
                  at,
                  workoutLogId: payload.workoutLogId,
                  content: await buildWorkoutCompletedSummaryForLLM(payload.workoutLogId, {
                    volumeStr: payload.volume ?? '0',
                    durationStr: payload.duration ?? '0m',
                    personalRecords: payload.personalRecords ?? 0,
                    weightUnit: payload.weightUnit ?? 'kg',
                    format: 'json',
                  }),
                };
              }

              return {
                role: 'user',
                at,
                content: `I completed the workout "${payload.workoutName}" (${payload.duration ?? '0m'}, ${payload.volume ?? '0'}, ${payload.personalRecords ?? 0} personal records).`,
              };
            }

            return {
              role: record.sender as 'user' | 'coach',
              at,
              content: historyText(
                record.message,
                record.summarizedMessage,
                historyWithoutCurrentMessage.length - 1 - index
              ),
            };
          };

          const historyEntries = await Promise.all(
            historyWithoutCurrentMessage.map(buildHistoryEntry)
          );

          const recentConversation = [
            ...historyEntries.slice(-6),
            { role: 'user' as const, content: text.trim() },
          ];
          let run: IntentionRun;

          if (pendingIntention === GENERATE_MEAL_PLAN) {
            run = await runMealPlanIntention(aiConfig, recentConversation, conversationContext, t);
          } else if (pendingIntention === GENERATE_MY_WORKOUTS) {
            run = await runWorkoutPlanIntention(
              aiConfig,
              recentConversation,
              conversationContext,
              t
            );
          } else if (pendingIntention === TRACK_MEAL) {
            run = await runTrackMealIntention(
              aiConfig,
              text.trim(),
              base64Image,
              setTrackMealProgress,
              formatEnergyWithUnit,
              t
            );
          } else if (
            pendingIntention === ANALYZE_PROGRESS ||
            pendingIntention === NUTRITION_CHECK
          ) {
            if (!userRecord) {
              throw new Error('The message was not saved');
            }

            const end = localCalendarDayDate(new Date());
            const start = localCalendarDayPlusDays(end, -7);

            void startCoachReply({
              kind: pendingIntention === ANALYZE_PROGRESS ? 'analyzeProgress' : 'nutritionCheck',
              aiConfig,
              context: conversationContext,
              text: text.trim(),
              userRecord,
              startDate: formatLocalCalendarDayIso(start),
              endDate: formatLocalCalendarDayIso(end),
              recentConversation: historyEntries.slice(-3),
            });
            return;
          } else {
            if (!userRecord) {
              throw new Error('The message was not saved');
            }

            void startCoachReply({
              kind: 'chat',
              aiConfig,
              context: conversationContext,
              text: text.trim(),
              userRecord,
              history: historyEntries,
            });
            return;
          }

          if (!run.ok) {
            await abandonSend(userRecord, text, failureMessage(run.failure));
            return;
          }

          userRecord ??= await saveUserMessage();

          const coachRecord = await persistCoachReply({
            context: conversationContext,
            reply: run.reply,
            userRecord,
            payloadJson: run.payloadJson,
          });
          rawMessagesRef.current = [...rawMessagesRef.current, coachRecord];
          setMessages((prev) => [toGiftedMessage(coachRecord), ...prev]);
          setCurrentOffset((prev) => prev + 1);

          await AsyncStorage.removeItem(CHAT_INTENTION_KEY).catch((error) => {
            handleError(error, 'useChatMessages.clearIntention');
          });
          setPendingIntention(null);

          completed = true;
        } catch (error) {
          console.error('[useChatMessages] sendMessage error:', error);
          reportAiError(error, 'useChatMessages.sendMessage');
          const actionable = describeAiError(error, t);
          const creditsExhausted = error instanceof AiCreditsError || isAiCreditsError(error);
          if (creditsExhausted) {
            setEphemeralCreditsError(true);
          }

          await abandonSend(
            userRecord,
            text,
            creditsExhausted
              ? t('coach.errors.creditsExhausted')
              : (actionable ?? t('coach.errors.generalError'))
          );
        } finally {
          if (draftId && !completed) {
            const failedDraftId = draftId;
            setMessages((prev) => prev.filter((m) => m._id !== failedDraftId));
            returnedImage = base64Image ?? null;
          }

          setIsSending(false);
          setTrackMealProgress(null);
        }
      };

      await attempt();
      return returnedImage;
    },
    [
      isSending,
      t,
      clearFailedMessageText,
      conversationContext,
      formatEnergyWithUnit,
      abandonSend,
      failureMessage,
    ]
  );

  const markMealAsTracked = useCallback(
    async (
      messageId: string,
      mealIndex: number,
      ingredients: TrackMealIngredient[],
      date: Date,
      logMealType: MealType,
      portionGrams: number,
      mealName?: string,
      consumedTime?: Date
    ) => {
      let parsedPayload: ChatMessagePayload | null = null;
      const msgRecord = rawMessagesRef.current.find((r) => r.id === messageId);
      if (msgRecord?.payloadJson) {
        try {
          parsedPayload = JSON.parse(msgRecord.payloadJson) as ChatMessagePayload;
        } catch {}
      }

      const savedImageUri =
        parsedPayload && isTrackMealPayload(parsedPayload) && parsedPayload.mealImageUri
          ? parsedPayload.mealImageUri
          : undefined;

      await logTrackedMeal({
        ingredients,
        date,
        mealType: logMealType,
        portionGrams,
        mealName,
        imageUrl: savedImageUri,
        consumedTime,
      });

      triggerConfetti(ConfettiActivity.FIRST_NUTRITION_LOG);
      if (parsedPayload && isTrackMealPayload(parsedPayload)) {
        const updated: TrackMealPayload = {
          ...parsedPayload,
          meals: parsedPayload.meals.map((m, i) =>
            i === mealIndex ? { ...m, was_tracked: true } : m
          ),
        };
        await ChatService.updateMessagePayload(messageId, JSON.stringify(updated));
      }

      setMessages((prev) =>
        prev.map((msg) => {
          if (msg._id !== messageId || !msg.meal) {
            return msg;
          }

          return {
            ...msg,
            meal: {
              ...msg.meal,
              meals: msg.meal.meals.map((m, i) =>
                i === mealIndex ? { ...m, wasTracked: true } : m
              ),
            },
          };
        })
      );
    },
    [triggerConfetti]
  );

  const markPlanSaved = useCallback(
    async (messageId: string, payload: MealPlanPayload | WorkoutPlanPayload) => {
      setMessages((prev) =>
        prev.map((msg) => {
          if (msg._id !== messageId) {
            return msg;
          }

          return payload.type === 'mealPlan'
            ? { ...msg, mealPlan: payload }
            : { ...msg, workoutPlan: payload };
        })
      );

      try {
        await ChatService.updateMessagePayload(messageId, JSON.stringify(payload));
      } catch (error) {
        handleError(error, 'useChatMessages.markPlanSaved', { showSnackbar: false });
      }
    },
    []
  );

  const saveSuggestedWorkoutPlan = useCallback(
    async (messageId: string, plan: PreparedWorkoutPlan) => {
      const { templateIds, planId, planName } = await saveWorkoutPlan(plan);
      await markPlanSaved(messageId, {
        type: 'workoutPlan',
        templateIds,
        count: templateIds.length,
        planId: planId ?? undefined,
        planName,
      });
    },
    [markPlanSaved]
  );

  const saveSuggestedMealPlan = useCallback(
    async (messageId: string, plan: PreparedMealPlan) => {
      const meals = await saveMealPlan(plan);
      await markPlanSaved(messageId, {
        type: 'mealPlan',
        mealIds: meals.map((meal) => meal.id),
        count: meals.length,
        meals,
      });
    },
    [markPlanSaved]
  );

  const replyHere = coachReply?.context === conversationContext ? coachReply : null;
  const streamingMessage: ExtendedIMessage | null = replyHere?.text
    ? {
        _id: 'streaming-reply',
        text: replyHere.text,
        createdAt: new Date(replyHere.startedAt),
        user: COACH_USER,
      }
    : null;
  const isReplyPending = replyHere !== null;
  const replyPhase = replyHere && !replyHere.text ? (replyHere.phase ?? null) : null;

  const ephemeralErrorAsMessage = useMemo((): ExtendedIMessage | null => {
    if (!ephemeralErrorMessage) {
      return null;
    }

    return {
      _id: 'ephemeral-error',
      text: ephemeralErrorMessage,
      createdAt: new Date(),
      user: COACH_USER,
      showSettingsButton: ephemeralCreditsError,
    };
  }, [ephemeralErrorMessage, ephemeralCreditsError]);

  const isShowingContext = loadedContext === conversationContext;

  return {
    messages: isShowingContext ? messages : NO_MESSAGES,
    pendingCoachMessage,
    streamingMessage,
    replyPhase,
    isLoading: !isShowingContext,
    isLoadingMore,
    isSending: isSending || isReplyPending,
    trackMealProgress,
    hasMore,
    loadMore,
    sendMessage,
    clearHistory,
    addPendingCoachMessage,
    clearPendingCoachMessage,
    failedMessageText,
    clearFailedMessageText,
    ephemeralErrorAsMessage,
    isCreditsError: ephemeralCreditsError,
    deleteMessage,
    markMealAsTracked,
    saveSuggestedWorkoutPlan,
    saveSuggestedMealPlan,
    pendingIntention,
    setIntention: async (intention: ChatIntention) => {
      await AsyncStorage.setItem(CHAT_INTENTION_KEY, intention);
      setPendingIntention(intention);
    },
    clearIntention: async () => {
      await AsyncStorage.removeItem(CHAT_INTENTION_KEY);
      setPendingIntention(null);
    },
    showConfetti,
  };
}
