import {
  type AppLockArea,
  BALANCE_SCORE_SOURCES,
  type BalanceScoreSource,
} from '@/constants/settings';
import { type TrackingFocus, tracksNutrition, tracksWorkouts } from '@/constants/trackingFocus';

export const BALANCE_SCORE_LOCK_AREAS: Record<BalanceScoreSource, readonly AppLockArea[]> = {
  training: ['workout', 'progress'],
  diet: ['nutrition', 'progress'],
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

export function shownBalanceScores(visibility: BalanceScoreVisibility): BalanceScoreSource[] {
  const shown: Record<BalanceScoreSource, boolean> = {
    training: isTrainingBalanceShown(visibility),
    diet: isDietBalanceShown(visibility),
  };

  return BALANCE_SCORE_SOURCES.filter((source) => shown[source]);
}

export function unlockedBalanceScores(
  sources: readonly BalanceScoreSource[],
  isLocked: (area: AppLockArea) => boolean
): BalanceScoreSource[] {
  return sources.filter((source) => !BALANCE_SCORE_LOCK_AREAS[source].some(isLocked));
}
