import { WorkoutService } from '@/database/services/WorkoutService';
import i18n from '@/lang/lang';
import type { CoachFeedbackJob } from '@/services/coachReplyStream';
import { formatLocalCalendarDayIso, parseLocalCalendarDate } from '@/utils/calendarDate';
import { clampReviewStart, periodReviewLimits } from '@/utils/periodReviewRange';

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

function periodQuestion(job: Extract<CoachFeedbackJob, { kind: 'periodReview' }>): string {
  const { maxDays } = periodReviewLimits(job.aiConfig.provider);
  const range = {
    start: formatDay(clampReviewStart(job.startDate, job.endDate, maxDays)),
    end: formatDay(job.endDate),
  };
  if (job.areas.training && job.areas.nutrition) {
    return i18n.t('coach.feedback.request.period', range);
  }

  return job.areas.training
    ? i18n.t('coach.feedback.request.training', range)
    : i18n.t('coach.feedback.request.nutrition', range);
}

export async function coachFeedbackRequestText(job: CoachFeedbackJob): Promise<string> {
  switch (job.kind) {
    case 'mealCritique':
      return withRemarks(
        i18n.t('coach.feedback.request.meal', { date: formatDay(job.date), meal: job.mealLabel }),
        job.userRemarks
      );
    case 'dayCritique':
      return withRemarks(
        i18n.t('coach.feedback.request.day', { date: formatDay(job.date) }),
        job.userRemarks
      );
    case 'workoutFeedback': {
      const { workoutLog } = await WorkoutService.getWorkoutWithDetails(job.workoutLogId);

      return i18n.t('coach.feedback.request.workout', {
        date: formatDay(formatLocalCalendarDayIso(new Date(workoutLog.startedAt))),
        name: workoutLog.workoutName,
      });
    }

    case 'periodReview':
      return periodQuestion(job);
  }
}
