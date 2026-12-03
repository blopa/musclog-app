import { SETTINGS } from '@/constants/settingDefinitions';
import { NutritionGoalService } from '@/database/services/NutritionGoalService';
import { SettingsService } from '@/database/services/SettingsService';
import { WeeklyReviewService } from '@/database/services/WeeklyReviewService';
import { attempt, readTrainingWeek } from '@/services/coachSnapshot';
import { localDayStartMs } from '@/utils/calendarDate';
import { formatReviewState, type ReviewComeback } from '@/utils/coachContext/formatReviewState';
import type { ContextBlock, Retriever } from '@/utils/coachContext/types';
import {
  COMEBACK_RAMP_WEEKS,
  comebackPhase,
  comebackWeek,
  currentWorkoutRamp,
} from '@/utils/comeback/comebackProgram';
import { hasWeeklyActivity } from '@/utils/weeklyReviewEmptyState';
import { weeklyReviewPeriod } from '@/utils/weeklyReviewPeriod';

async function isReviewWaiting(now: Date): Promise<boolean> {
  const weekday = await SettingsService.get(SETTINGS.reviewWeekday);
  const period = weeklyReviewPeriod(now, weekday);
  const activity = await WeeklyReviewService.weekActivity(period.start, period.end);
  if (!hasWeeklyActivity(activity)) {
    return false;
  }

  const [goal, intuitive, reviews] = await Promise.all([
    NutritionGoalService.getCurrent(),
    SettingsService.getIntuitiveEatingMode(),
    WeeklyReviewService.history(),
  ]);
  const review = reviews.find(
    (row) => row.periodEnd === period.end && (row.nutritionGoalId ?? null) === (goal?.id ?? null)
  );
  const trainingDone =
    !activity.everWorkout ||
    reviews.some((row) => row.periodEnd === period.end && !!row.trainingReviewedAt);
  const reviewed = trainingDone && (!goal || intuitive || !!review?.nutritionReviewedAt);

  return !reviewed;
}

async function readComeback(now: Date): Promise<ReviewComeback | null> {
  const state = await SettingsService.get(SETTINGS.comebackState);
  const today = localDayStartMs(now);
  const phase = comebackPhase(state, today);
  if (phase === 'none' || phase === 'ended') {
    return null;
  }

  return {
    phase,
    week: comebackWeek(state, today),
    rampWeeks: COMEBACK_RAMP_WEEKS,
    ramp: currentWorkoutRamp(state, today),
  };
}

export const retrieveReviewState: Retriever = async (request): Promise<ContextBlock | null> => {
  const [trainingWeek, reviewWaiting, comeback] = await Promise.all([
    attempt('reviewState.trainingWeek', () => readTrainingWeek(request.now), null),
    attempt('reviewState.weeklyReview', () => isReviewWaiting(request.now), false),
    attempt('reviewState.comeback', () => readComeback(request.now), null),
  ]);

  const text = formatReviewState({ trainingWeek, reviewWaiting, comeback });
  return text ? { label: 'review_state', ...text } : null;
};
