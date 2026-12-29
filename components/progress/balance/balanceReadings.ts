import { DIET_BALANCE_BAND_KEYS } from '@/components/progress/dietBalanceCopy';
import { TRAINING_BALANCE_BAND_KEYS } from '@/components/progress/trainingBalanceCopy';
import type { BalanceScoreSource } from '@/constants/settings';
import type { DietQualityScoreSummary } from '@/utils/dietQuality/types';
import type { TrainingBalanceSummary } from '@/utils/trainingBalance/types';

export const BALANCE_SCORE_COPY = {
  training: {
    labelKey: 'widgets.balance.training',
    titleKey: 'trainingBalance.title',
    outOfKey: 'trainingBalance.outOf100',
    tilt: -8,
  },
  diet: {
    labelKey: 'widgets.balance.diet',
    titleKey: 'dietBalance.title',
    outOfKey: 'dietBalance.outOf100',
    tilt: -12,
  },
} as const satisfies Record<
  BalanceScoreSource,
  { labelKey: string; titleKey: string; outOfKey: string; tilt: number }
>;

export type BalanceReading =
  { kind: 'score'; score: number; bandKey: string } | { kind: 'note'; noteKey: string };

export function trainingBalanceReading(
  summary: Exclude<TrainingBalanceSummary, { status: 'hidden' }>
): BalanceReading {
  switch (summary.status) {
    case 'scored':
      return {
        kind: 'score',
        score: summary.score,
        bandKey: TRAINING_BALANCE_BAND_KEYS[summary.band],
      };
    case 'building':
      return { kind: 'note', noteKey: 'widgets.balance.takingShape' };
    case 'activity':
      return { kind: 'note', noteKey: 'widgets.balance.cardioOnly' };
    case 'easing':
      return { kind: 'note', noteKey: 'widgets.balance.easingBack' };
  }
}

export function dietBalanceReading(summary: DietQualityScoreSummary): BalanceReading {
  switch (summary.status) {
    case 'scored':
      return { kind: 'score', score: summary.score, bandKey: DIET_BALANCE_BAND_KEYS[summary.band] };
    case 'insufficient_days':
      return { kind: 'note', noteKey: 'widgets.balance.moreDays' };
    case 'insufficient_coverage':
      return { kind: 'note', noteKey: 'widgets.balance.missingData' };
  }
}
