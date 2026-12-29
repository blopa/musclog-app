import {
  type AppLockArea,
  BALANCE_SCORE_SOURCES,
  type BalanceScoreSource,
} from '@/constants/settings';
import { type TrackingFocus, tracksNutrition, tracksWorkouts } from '@/constants/trackingFocus';
import type { DietQualityScoreSummary } from '@/utils/dietQuality/types';
import type { TrainingBalanceSummary } from '@/utils/trainingBalance/types';

export const BALANCE_SCORE_LOCK_AREAS: Record<BalanceScoreSource, readonly AppLockArea[]> = {
  training: ['workout', 'progress'],
  diet: ['nutrition', 'progress'],
};

export const BALANCE_SCORE_TABLES: Record<BalanceScoreSource, readonly string[]> = {
  training: ['workout_logs', 'workout_log_sets', 'weekly_reviews', 'nutrition_goals', 'users'],
  diet: ['nutrition_logs', 'foods', 'food_portions', 'user_metrics', 'users', 'nutrition_goals'],
};

export type BalanceScoreVisibility = {
  showTrainingBalance: boolean;
  showDietBalance: boolean;
  trackingFocus: TrackingFocus;
  isIntakeHidden: boolean;
};

export function isTrainingBalanceShown({
  showTrainingBalance,
  trackingFocus,
}: Pick<BalanceScoreVisibility, 'showTrainingBalance' | 'trackingFocus'>): boolean {
  return showTrainingBalance && tracksWorkouts(trackingFocus);
}

export function isDietBalanceShown({
  showDietBalance,
  trackingFocus,
  isIntakeHidden,
}: Omit<BalanceScoreVisibility, 'showTrainingBalance'>): boolean {
  return showDietBalance && !isIntakeHidden && tracksNutrition(trackingFocus);
}

export function enabledBalanceScores({
  showTrainingBalance,
  showDietBalance,
  isIntakeHidden,
}: Omit<BalanceScoreVisibility, 'trackingFocus'>): BalanceScoreSource[] {
  const enabled: Record<BalanceScoreSource, boolean> = {
    training: showTrainingBalance,
    diet: showDietBalance && !isIntakeHidden,
  };

  return BALANCE_SCORE_SOURCES.filter((source) => enabled[source]);
}

const FOCUS_TRACKS: Record<BalanceScoreSource, (focus: TrackingFocus) => boolean> = {
  training: tracksWorkouts,
  diet: tracksNutrition,
};

export function hasTrainingBalanceData({ status }: TrainingBalanceSummary): boolean {
  return status !== 'hidden' && status !== 'easing';
}

export function hasDietBalanceData({ loggedDayCount }: DietQualityScoreSummary): boolean {
  return loggedDayCount > 0;
}

export function belongsOnBalanceCard(
  source: BalanceScoreSource,
  trackingFocus: TrackingFocus,
  hasData: boolean
): boolean {
  return FOCUS_TRACKS[source](trackingFocus) || hasData;
}

export function unlockedBalanceScores(
  sources: readonly BalanceScoreSource[],
  isLocked: (area: AppLockArea) => boolean
): BalanceScoreSource[] {
  return sources.filter((source) => !BALANCE_SCORE_LOCK_AREAS[source].some(isLocked));
}
