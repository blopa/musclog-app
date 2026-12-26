import type { ConversationContext } from '@/constants/chat';
import type { MealType } from '@/database/models/NutritionLog';
import { WorkoutService } from '@/database/services/WorkoutService';
import i18n from '@/lang/lang';
import { formatLocalCalendarDayIso, parseLocalCalendarDate } from '@/utils/calendarDate';
import type { CoachAIConfig, CoachStream } from '@/utils/coachAI';
import type { CoachContextSource } from '@/utils/coachContext/contextSources';
import { getDiaryCritique, getPeriodReview, getRecentWorkoutInsights } from '@/utils/coachFeatures';
import { type PeriodReviewAreas, periodReviewStart } from '@/utils/periodReviewRange';

export type DiaryMeal = { mealType: MealType; groupId?: string; label: string };

type FeedbackParams = {
  diaryCritique: { date: string; meal?: DiaryMeal; userRemarks?: string };
  workoutFeedback: { workoutLogId: string };
  periodReview: { startDate: string; endDate: string; areas: PeriodReviewAreas };
};

export type CoachFeedbackKind = keyof FeedbackParams;

type RequestSettings = { aiConfig: CoachAIConfig; context: ConversationContext };

export type CoachFeedbackRequest = {
  [K in CoachFeedbackKind]: { kind: K } & FeedbackParams[K];
}[CoachFeedbackKind];

export type CoachFeedbackJob = CoachFeedbackRequest & RequestSettings;

type FeedbackKind<K extends CoachFeedbackKind> = {
  errorKey: string;
  conversation: (params: FeedbackParams[K]) => ConversationContext;
  question: (job: FeedbackParams[K] & RequestSettings) => string | Promise<string>;
  answer: (
    job: FeedbackParams[K] & RequestSettings,
    stream: CoachStream
  ) => Promise<{ text: string | null; sources: CoachContextSource[] }>;
};

function formatDay(isoDay: string): string {
  return new Intl.DateTimeFormat(i18n.resolvedLanguage ?? i18n.language, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(parseLocalCalendarDate(isoDay));
}

function withRemarks(question: string, remarks: string | undefined): string {
  return remarks?.trim() ? `${question}\n\n${remarks.trim()}` : question;
}

const PROFILE: CoachContextSource = { kind: 'profile' };

export const COACH_FEEDBACK: { [K in CoachFeedbackKind]: FeedbackKind<K> } = {
  diaryCritique: {
    errorKey: 'coach.errors.feedbackFailed',
    conversation: () => 'nutrition',
    question: ({ date, meal, userRemarks }) =>
      withRemarks(
        meal
          ? i18n.t('coach.feedback.request.meal', { date: formatDay(date), meal: meal.label })
          : i18n.t('coach.feedback.request.day', { date: formatDay(date) }),
        userRemarks
      ),
    answer: async ({ aiConfig, date, meal, userRemarks }, stream) => ({
      text: await getDiaryCritique(aiConfig, date, meal, userRemarks, stream),
      sources: [PROFILE, meal ? { kind: 'meal' } : { kind: 'foodDay', day: date, itemized: true }],
    }),
  },
  workoutFeedback: {
    errorKey: 'workout.summary.failedToGetFeedback',
    conversation: () => 'exercise',
    question: async ({ workoutLogId }) => {
      const { startedAt, workoutName } = await WorkoutService.getWorkoutLog(workoutLogId);

      return i18n.t('coach.feedback.request.workout', {
        date: formatDay(formatLocalCalendarDayIso(new Date(startedAt))),
        name: workoutName,
      });
    },
    answer: async ({ aiConfig, workoutLogId }, stream) => ({
      text: await getRecentWorkoutInsights(aiConfig, workoutLogId, stream),
      sources: [PROFILE, { kind: 'workout' }],
    }),
  },
  periodReview: {
    errorKey: 'coach.errors.feedbackFailed',
    conversation: ({ areas }) => {
      if (areas.training && areas.nutrition) {
        return 'general';
      }

      return areas.training ? 'exercise' : 'nutrition';
    },
    question: ({ aiConfig, startDate, endDate, areas }) => {
      const range = {
        start: formatDay(periodReviewStart(startDate, endDate, aiConfig.provider)),
        end: formatDay(endDate),
      };
      if (areas.training && areas.nutrition) {
        return i18n.t('coach.feedback.request.period', range);
      }

      return areas.training
        ? i18n.t('coach.feedback.request.training', range)
        : i18n.t('coach.feedback.request.nutrition', range);
    },
    answer: async ({ aiConfig, context, startDate, endDate, areas }, stream) => {
      const review = await getPeriodReview(aiConfig, startDate, endDate, areas, context, stream);
      const from = review?.from ?? startDate;
      const training: CoachContextSource[] = areas.training
        ? [{ kind: 'workoutDays', from, to: endDate }]
        : [];
      const nutrition: CoachContextSource[] = areas.nutrition
        ? [{ kind: 'foodDays', from, to: endDate, days: null }, { kind: 'body' }]
        : [];

      return { text: review?.text ?? null, sources: [PROFILE, ...training, ...nutrition] };
    },
  },
};

export function coachFeedbackContext<K extends CoachFeedbackKind>(
  request: { kind: K } & FeedbackParams[K]
): ConversationContext {
  return COACH_FEEDBACK[request.kind].conversation(request);
}

export function coachFeedbackQuestion<K extends CoachFeedbackKind>(
  job: { kind: K } & FeedbackParams[K] & RequestSettings
): string | Promise<string> {
  return COACH_FEEDBACK[job.kind].question(job);
}

export function answerCoachFeedback<K extends CoachFeedbackKind>(
  job: { kind: K } & FeedbackParams[K] & RequestSettings,
  stream: CoachStream
) {
  return COACH_FEEDBACK[job.kind].answer(job, stream);
}
