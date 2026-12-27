import type { ConversationContext } from '@/constants/chat';
import { WorkoutService } from '@/database/services/WorkoutService';
import i18n from '@/lang/lang';
import type { DiaryScope } from '@/services/coachReviewPrompts';
import { formatLocalCalendarDayIso, parseLocalCalendarDate } from '@/utils/calendarDate';
import type { CoachAIConfig, CoachStream } from '@/utils/coachAI';
import {
  type CoachReview,
  getDiaryCritique,
  getPeriodReview,
  getRecentWorkoutInsights,
} from '@/utils/coachFeatures';
import type { PeriodReviewAreas } from '@/utils/periodReviewRange';

export type DiaryMeal = DiaryScope & { label: string };

type DiaryCritiqueRequest = {
  kind: 'diaryCritique';
  date: string;
  meal?: DiaryMeal;
  userRemarks?: string;
};

type WorkoutFeedbackRequest = { kind: 'workoutFeedback'; workoutLogId: string };

type PeriodReviewRequest = {
  kind: 'periodReview';
  startDate: string;
  endDate: string;
  areas: PeriodReviewAreas;
};

export type CoachFeedbackRequest =
  DiaryCritiqueRequest | WorkoutFeedbackRequest | PeriodReviewRequest;

export type CoachFeedbackKind = CoachFeedbackRequest['kind'];

export type CoachFeedback = {
  context: ConversationContext;
  question: () => Promise<string>;
  answer: (aiConfig: CoachAIConfig, stream: CoachStream) => Promise<CoachReview | null>;
};

function formatDay(isoDay: string): string {
  return new Intl.DateTimeFormat(i18n.resolvedLanguage ?? i18n.language, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(parseLocalCalendarDate(isoDay));
}

function diaryCritique({ date, meal, userRemarks }: DiaryCritiqueRequest): CoachFeedback {
  return {
    context: 'nutrition',
    question: async () => {
      const asked = meal
        ? i18n.t('coach.feedback.request.meal', { date: formatDay(date), meal: meal.label })
        : i18n.t('coach.feedback.request.day', { date: formatDay(date) });
      const remarks = userRemarks?.trim();

      return remarks ? `${asked}\n\n${remarks}` : asked;
    },
    answer: (aiConfig, stream) => getDiaryCritique(aiConfig, date, meal, userRemarks, stream),
  };
}

function workoutFeedback({ workoutLogId }: WorkoutFeedbackRequest): CoachFeedback {
  return {
    context: 'exercise',
    question: async () => {
      const { startedAt, workoutName } = await WorkoutService.getWorkoutLog(workoutLogId);

      return i18n.t('coach.feedback.request.workout', {
        date: formatDay(formatLocalCalendarDayIso(new Date(startedAt))),
        name: workoutName,
      });
    },
    answer: (aiConfig, stream) => getRecentWorkoutInsights(aiConfig, workoutLogId, stream),
  };
}

function periodReview({ startDate, endDate, areas }: PeriodReviewRequest): CoachFeedback {
  const { training, nutrition } = areas;
  let context: ConversationContext = training ? 'exercise' : 'nutrition';
  if (training && nutrition) {
    context = 'general';
  }

  return {
    context,
    question: async () => {
      const range = { start: formatDay(startDate), end: formatDay(endDate) };
      if (training && nutrition) {
        return i18n.t('coach.feedback.request.period', range);
      }

      return training
        ? i18n.t('coach.feedback.request.training', range)
        : i18n.t('coach.feedback.request.nutrition', range);
    },
    answer: (aiConfig, stream) =>
      getPeriodReview(aiConfig, startDate, endDate, areas, context, stream),
  };
}

export function describeCoachFeedback(request: CoachFeedbackRequest): CoachFeedback {
  switch (request.kind) {
    case 'diaryCritique':
      return diaryCritique(request);
    case 'workoutFeedback':
      return workoutFeedback(request);
    case 'periodReview':
      return periodReview(request);
  }
}
