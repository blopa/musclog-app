import AsyncStorage from '@react-native-async-storage/async-storage';
import { randomUUID } from 'expo-crypto';
import { AppState, type AppStateStatus } from 'react-native';

import { CHAT_INTENTION_KEY, type ConversationContext } from '@/constants/chat';
import { COACH_REPLY_JOURNAL, COACH_RESTORED_COMPOSER } from '@/constants/misc';
import type ChatMessage from '@/database/models/ChatMessage';
import { AiCustomPromptService } from '@/database/services/AiCustomPromptService';
import { ChatService } from '@/database/services/ChatService';
import i18n from '@/lang/lang';
import { coachFeedbackRequestText } from '@/services/coachFeedbackRequest';
import {
  type CoachReplyKind,
  emitCoachReplyEvent,
  getActiveCoachReplyId,
  isCoachReplyViewed,
  setActiveCoachReplyId,
  setCoachReplySnapshot,
} from '@/services/coachReplyStore';
import { formatLocalCalendarDayIso } from '@/utils/calendarDate';
import {
  type ChatHistoryEntry,
  type CoachAIConfig,
  type CoachResponse,
  type CoachStream,
  isOnDeviceConfig,
  sendCoachMessage,
} from '@/utils/coachAI';
import type { CoachContextReport, CoachContextSource } from '@/utils/coachContext/contextSources';
import {
  getDayCritique,
  getMealCritique,
  getNutritionInsights,
  getPeriodReview,
  getRecentWorkoutInsights,
  getRecentWorkoutsInsights,
} from '@/utils/coachFeatures';
import { readEncryptedJson, writeEncryptedJson } from '@/utils/encryptedJsonStorage';
import { isRecord } from '@/utils/isRecord';
import {
  clampReviewStart,
  type PeriodReviewAreas,
  periodReviewLimits,
} from '@/utils/periodReviewRange';
import { createThrottledEmitter } from '@/utils/throttledEmitter';

const UI_EMIT_INTERVAL_MS = 60;
const JOURNAL_INTERVAL_MS = 1000;
const SUMMARY_LENGTH = 200;

type JobBase = { aiConfig: CoachAIConfig; context: ConversationContext };

type AskedJobBase = JobBase & { userRecord: ChatMessage };

type TypedJobBase = AskedJobBase & { text: string };

export type CoachReplyJob =
  | (TypedJobBase & { kind: 'chat'; history: ChatHistoryEntry[] })
  | (TypedJobBase & {
      kind: 'analyzeProgress' | 'nutritionCheck';
      startDate: string;
      endDate: string;
      recentConversation: ChatHistoryEntry[];
    })
  | (AskedJobBase & {
      kind: 'mealCritique';
      date: string;
      mealLabel: string;
      mealType: string;
      foods: { name: string; gramWeight: number }[];
      totals: { calories: number; protein: number; carbs: number; fat: number };
      userRemarks?: string;
    })
  | (AskedJobBase & { kind: 'dayCritique'; date: string; userRemarks?: string })
  | (AskedJobBase & { kind: 'workoutFeedback'; workoutLogId: string })
  | (AskedJobBase & {
      kind: 'periodReview';
      startDate: string;
      endDate: string;
      areas: PeriodReviewAreas;
    });

type JobKind = CoachReplyKind;

type BeforeAsking<T> = T extends unknown ? Omit<T, 'userRecord'> : never;

export type CoachFeedbackJob = BeforeAsking<
  Extract<
    CoachReplyJob,
    { kind: 'mealCritique' | 'dayCritique' | 'workoutFeedback' | 'periodReview' }
  >
>;

const CONSUMES_INTENTION: Partial<Record<JobKind, true>> = {
  analyzeProgress: true,
  nutritionCheck: true,
};

function contextPayloadJson(report: CoachContextReport | undefined): string | undefined {
  return report && report.sources.length > 0
    ? JSON.stringify({ type: 'coachContext', ...report })
    : undefined;
}

export async function persistCoachReply(params: {
  context: ConversationContext;
  reply: CoachResponse;
  userRecord?: ChatMessage | null;
  payloadJson?: string;
}): Promise<ChatMessage> {
  const { context, reply, userRecord, payloadJson } = params;
  if (reply.sumUserMsg && userRecord) {
    await ChatService.updateMessageSummary(userRecord, reply.sumUserMsg);
  }

  if (reply.rememberMe?.trim()) {
    await AiCustomPromptService.createPrompt(
      `Memory from ${formatLocalCalendarDayIso(new Date())}`,
      reply.rememberMe.trim(),
      true,
      context,
      'memory'
    );
  }

  return ChatService.saveMessage({
    sender: 'coach',
    message: reply.msg4User,
    summarizedMessage: reply.sumMsg,
    payloadJson: payloadJson ?? contextPayloadJson(reply.contextReport),
    context,
  });
}

type JournalEntry = {
  jobId: string;
  kind: JobKind;
  context: ConversationContext;
  userRecordId?: string;
  composerText?: string;
  text: string;
  startedAt: number;
};

const CONVERSATION_CONTEXTS_SET = new Set<string>(['general', 'exercise', 'nutrition']);
const JOB_KINDS = new Set<string>([
  'chat',
  'analyzeProgress',
  'nutritionCheck',
  'mealCritique',
  'dayCritique',
  'workoutFeedback',
  'periodReview',
]);

function parseJournal(value: unknown): JournalEntry | null {
  if (!isRecord(value)) {
    return null;
  }

  const { jobId, kind, context, userRecordId, composerText, text, startedAt } = value;
  if (
    typeof jobId !== 'string' ||
    typeof kind !== 'string' ||
    !JOB_KINDS.has(kind) ||
    typeof context !== 'string' ||
    !CONVERSATION_CONTEXTS_SET.has(context) ||
    typeof text !== 'string' ||
    typeof startedAt !== 'number'
  ) {
    return null;
  }

  return {
    jobId,
    kind: kind as JobKind,
    context: context as ConversationContext,
    userRecordId: typeof userRecordId === 'string' ? userRecordId : undefined,
    composerText: typeof composerText === 'string' ? composerText : undefined,
    text,
    startedAt,
  };
}

let journalWrites: Promise<void> = Promise.resolve();

function queueJournal(entry: JournalEntry | null): Promise<void> {
  journalWrites = journalWrites
    .then(() =>
      entry
        ? writeEncryptedJson(COACH_REPLY_JOURNAL, entry)
        : AsyncStorage.removeItem(COACH_REPLY_JOURNAL)
    )
    .catch((error) => console.warn('[coachReplyStream] journal write failed:', error));

  return journalWrites;
}

type RestoredComposer = { context: ConversationContext; text: string };

async function storeRestoredComposer(context: ConversationContext, text: string): Promise<void> {
  const entry: RestoredComposer = { context, text };
  try {
    await writeEncryptedJson(COACH_RESTORED_COMPOSER, entry);
  } catch (error) {
    console.warn('[coachReplyStream] could not keep the message for the composer:', error);
  }
}

export async function consumeRestoredComposerText(
  context: ConversationContext
): Promise<string | null> {
  const stored = await readEncryptedJson(COACH_RESTORED_COMPOSER).catch(() => null);
  if (!isRecord(stored) || typeof stored.text !== 'string') {
    if (stored !== null) {
      await AsyncStorage.removeItem(COACH_RESTORED_COMPOSER);
    }

    return null;
  }

  if (stored.context !== context) {
    return null;
  }

  await AsyncStorage.removeItem(COACH_RESTORED_COMPOSER);

  return stored.text;
}

function summaryOf(text: string): string {
  return text.substring(0, SUMMARY_LENGTH);
}

function failureMessage(kind: JobKind): string {
  // eslint-disable-next-line @typescript-eslint/switch-exhaustiveness-check
  switch (kind) {
    case 'analyzeProgress':
      return i18n.t('coach.errors.progressInsightFailed');
    case 'nutritionCheck':
      return i18n.t('coach.errors.nutritionInsightFailed');
    case 'mealCritique':
      return i18n.t('food.actions.getMealInsightsError');
    case 'workoutFeedback':
      return i18n.t('workout.summary.failedToGetFeedback');
    case 'dayCritique':
    case 'periodReview':
      return i18n.t('coach.errors.feedbackFailed');
    default:
      return i18n.t('coach.errors.generalError');
  }
}

function periodReviewSources(
  job: Extract<CoachReplyJob, { kind: 'periodReview' }>
): CoachContextSource[] {
  const { maxDays } = periodReviewLimits(job.aiConfig.provider);
  const from = clampReviewStart(job.startDate, job.endDate, maxDays);
  const training: CoachContextSource[] = job.areas.training
    ? [{ kind: 'workoutDays', from, to: job.endDate }]
    : [];
  const nutrition: CoachContextSource[] = job.areas.nutrition
    ? [{ kind: 'foodDays', from, to: job.endDate, days: null }, { kind: 'body' }]
    : [];

  return [{ kind: 'profile' }, ...training, ...nutrition];
}

function insightSources(job: CoachReplyJob): CoachContextSource[] {
  const conversation = (history: readonly ChatHistoryEntry[]): CoachContextSource[] =>
    history.length > 0 ? [{ kind: 'conversation' }] : [];

  switch (job.kind) {
    case 'chat':
      return [];
    case 'analyzeProgress':
      return [
        { kind: 'profile' },
        { kind: 'workoutDays', from: job.startDate, to: job.endDate },
        ...conversation(job.recentConversation),
      ];
    case 'nutritionCheck':
      return [
        { kind: 'profile' },
        { kind: 'foodDays', from: job.startDate, to: job.endDate, days: null },
        { kind: 'body' },
        ...conversation(job.recentConversation),
      ];
    case 'mealCritique':
      return [{ kind: 'profile' }, { kind: 'meal' }];
    case 'workoutFeedback':
      return [{ kind: 'profile' }, { kind: 'workout' }];
    case 'dayCritique':
      return [{ kind: 'profile' }, { kind: 'foodDay', day: job.date, itemized: true }];
    case 'periodReview':
      return periodReviewSources(job);
  }
}

async function produce(job: CoachReplyJob, stream: CoachStream): Promise<CoachResponse | null> {
  const contextReport: CoachContextReport = {
    sources: insightSources(job),
    onDevice: isOnDeviceConfig(job.aiConfig),
  };
  const asReply = (text: string | null): CoachResponse | null =>
    text?.trim() ? { msg4User: text, sumMsg: summaryOf(text), contextReport } : null;

  switch (job.kind) {
    case 'chat':
      return sendCoachMessage(job.aiConfig, job.history, job.text, job.context, stream);
    case 'analyzeProgress':
      return asReply(
        await getRecentWorkoutsInsights(
          job.aiConfig,
          job.startDate,
          job.endDate,
          job.text,
          job.recentConversation,
          job.context,
          stream
        )
      );
    case 'nutritionCheck':
      return asReply(
        await getNutritionInsights(
          job.aiConfig,
          job.startDate,
          job.endDate,
          job.text,
          job.recentConversation,
          job.context,
          stream
        )
      );
    case 'mealCritique':
      return asReply(
        await getMealCritique(
          job.aiConfig,
          job.mealType,
          job.foods,
          job.totals,
          job.userRemarks,
          stream
        )
      );
    case 'workoutFeedback':
      return asReply(await getRecentWorkoutInsights(job.aiConfig, job.workoutLogId, stream));
    case 'dayCritique':
      return asReply(await getDayCritique(job.aiConfig, job.date, job.userRemarks, stream));
    case 'periodReview':
      return asReply(
        await getPeriodReview(
          job.aiConfig,
          job.startDate,
          job.endDate,
          job.areas,
          job.context,
          stream
        )
      );
  }
}

async function clearConsumedIntention(kind: JobKind): Promise<boolean> {
  if (!CONSUMES_INTENTION[kind]) {
    return false;
  }

  await AsyncStorage.removeItem(CHAT_INTENTION_KEY);

  return true;
}

type ActiveRun = {
  jobId: string;
  context: ConversationContext;
  cancelTimers: () => void;
};

let currentRun: ActiveRun | null = null;

export async function cancelCoachReply(context: ConversationContext): Promise<void> {
  if (!currentRun || currentRun.context !== context) {
    return;
  }

  const cancelled = currentRun;
  currentRun = null;
  cancelled.cancelTimers();
  releaseReply(cancelled.jobId);
  await queueJournal(null);
}

function claimReply(context: ConversationContext): { jobId: string; startedAt: number } {
  if (getActiveCoachReplyId() !== null) {
    throw new Error('A coach reply is already being written');
  }

  const jobId = randomUUID();
  const startedAt = Date.now();
  setActiveCoachReplyId(jobId);
  setCoachReplySnapshot({ jobId, context, text: '', startedAt });

  return { jobId, startedAt };
}

function releaseReply(jobId: string): void {
  if (getActiveCoachReplyId() === jobId) {
    setActiveCoachReplyId(null);
    setCoachReplySnapshot(null);
  }
}

export function startCoachReply(job: CoachReplyJob): Promise<void> {
  const { jobId, startedAt } = claimReply(job.context);

  return run(job, jobId, startedAt);
}

export async function startCoachFeedback(job: CoachFeedbackJob): Promise<void> {
  const { jobId, startedAt } = claimReply(job.context);
  let userRecord: ChatMessage;
  try {
    userRecord = await ChatService.saveMessage({
      sender: 'user',
      message: await coachFeedbackRequestText(job),
      context: job.context,
    });
  } catch (error) {
    releaseReply(jobId);
    throw error;
  }

  emitCoachReplyEvent({ type: 'sent', context: job.context, record: userRecord });
  void run({ ...job, userRecord }, jobId, startedAt);
}

async function run(job: CoachReplyJob, jobId: string, startedAt: number): Promise<void> {
  const journalBase: Omit<JournalEntry, 'text'> = {
    jobId,
    kind: job.kind,
    context: job.context,
    userRecordId: job.userRecord.id,
    composerText: 'text' in job ? job.text : undefined,
    startedAt,
  };
  let received = '';

  const activeRun: ActiveRun = { jobId, context: job.context, cancelTimers: () => {} };
  const isLive = () => currentRun === activeRun;

  const toUi = createThrottledEmitter<string>((text) => {
    if (isLive() && getActiveCoachReplyId() === jobId) {
      setCoachReplySnapshot({ jobId, context: job.context, text, startedAt });
    }
  }, UI_EMIT_INTERVAL_MS);
  const toJournal = createThrottledEmitter<string>((text) => {
    if (isLive()) {
      void queueJournal({ ...journalBase, text });
    }
  }, JOURNAL_INTERVAL_MS);
  activeRun.cancelTimers = () => {
    toUi.cancel();
    toJournal.cancel();
  };

  currentRun = activeRun;
  const appStateSubscription = AppState.addEventListener('change', (state: AppStateStatus) => {
    if (state !== 'active' && isLive()) {
      toJournal.flush();
    }
  });

  try {
    await queueJournal({ ...journalBase, text: '' });
    if (!isLive()) {
      return;
    }

    const reply = await produce(job, {
      onText: (text) => {
        if (!isLive()) {
          return;
        }

        received = text;
        toUi.push(text);
        toJournal.push(text);
      },
      onPhase: (phase) => {
        if (isLive() && getActiveCoachReplyId() === jobId && !received) {
          setCoachReplySnapshot({ jobId, context: job.context, text: '', startedAt, phase });
        }
      },
    });
    toUi.cancel();
    toJournal.cancel();
    if (!isLive()) {
      return;
    }

    if (!reply || !reply.msg4User.trim()) {
      await fail(job, jobId, received, null);
      return;
    }

    const record = await persistCoachReply({
      context: job.context,
      reply,
      userRecord: job.userRecord,
    });
    const consumedIntention = await clearConsumedIntention(job.kind);
    await queueJournal(null);
    emitCoachReplyEvent({
      type: 'saved',
      context: job.context,
      record,
      viewed: isCoachReplyViewed(job.context),
      consumedIntention,
    });
  } catch (error) {
    toUi.cancel();
    toJournal.cancel();
    if (!isLive()) {
      return;
    }

    await fail(job, jobId, received, error);
  } finally {
    appStateSubscription.remove();
    if (currentRun === activeRun) {
      currentRun = null;
    }

    releaseReply(jobId);
  }
}

async function fail(
  job: CoachReplyJob,
  jobId: string,
  received: string,
  error: unknown
): Promise<void> {
  if (AppState.currentState !== 'active' && received.trim()) {
    try {
      const record = await persistCoachReply({
        context: job.context,
        reply: { msg4User: received, sumMsg: summaryOf(received) },
      });
      const consumedIntention = await clearConsumedIntention(job.kind);
      await queueJournal(null);
      emitCoachReplyEvent({
        type: 'saved',
        context: job.context,
        record,
        viewed: isCoachReplyViewed(job.context),
        consumedIntention,
      });

      return;
    } catch (saveError) {
      console.warn('[coachReplyStream] could not keep the partial reply:', saveError);
    }
  }

  await queueJournal(null);
  await ChatService.deleteMessage(job.userRecord.id).catch(() => undefined);
  const restoredText = 'text' in job ? job.text : undefined;
  if (restoredText !== undefined) {
    await storeRestoredComposer(job.context, restoredText);
  }

  console.warn(`[coachReplyStream] ${job.kind} reply ${jobId} failed`, error);
  emitCoachReplyEvent({
    type: 'failed',
    context: job.context,
    kind: job.kind,
    userRecordId: job.userRecord.id,
    restoredText,
    error,
    fallbackMessage: failureMessage(job.kind),
  });
}

export async function recoverInterruptedCoachReply(): Promise<void> {
  if (getActiveCoachReplyId() !== null) {
    return;
  }

  const entry = parseJournal(await readEncryptedJson(COACH_REPLY_JOURNAL).catch(() => null));
  if (!entry) {
    await AsyncStorage.removeItem(COACH_REPLY_JOURNAL);

    return;
  }

  try {
    if (entry.text.trim()) {
      const latest = await ChatService.getMessagesByContext(entry.context, 3);
      const alreadySaved = latest.some(
        (record) =>
          record.sender === 'coach' &&
          record.createdAt >= entry.startedAt &&
          record.message.startsWith(entry.text)
      );
      if (!alreadySaved) {
        const record = await persistCoachReply({
          context: entry.context,
          reply: { msg4User: entry.text, sumMsg: summaryOf(entry.text) },
        });
        const consumedIntention = await clearConsumedIntention(entry.kind);
        emitCoachReplyEvent({
          type: 'saved',
          context: entry.context,
          record,
          viewed: isCoachReplyViewed(entry.context),
          consumedIntention,
        });
      }
    } else if (entry.userRecordId) {
      await ChatService.deleteMessage(entry.userRecordId).catch(() => undefined);
      if (entry.composerText !== undefined) {
        await storeRestoredComposer(entry.context, entry.composerText);
      }
    }
  } finally {
    await AsyncStorage.removeItem(COACH_REPLY_JOURNAL);
  }
}
