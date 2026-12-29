import { wellCoveredGroups } from '@/components/progress/trainingBalanceCopy';
import type {
  TrainingBalanceActivity,
  TrainingBalanceScored,
  TrainingBalanceSuggestion,
  TrainingBalanceSummary,
} from '@/utils/trainingBalance/types';

export type TrainingSummaryPlacement = 'card' | 'screen';

export type ShownTrainingSummary = Exclude<TrainingBalanceSummary, { status: 'hidden' }>;

export type BuildingTrainingSummary = Extract<TrainingBalanceSummary, { status: 'building' }>;

export type TrainingSummaryBlock =
  | { kind: 'score'; summary: TrainingBalanceScored }
  | { kind: 'details'; summary: TrainingBalanceScored; withParts: boolean }
  | { kind: 'suggestion'; suggestion: TrainingBalanceSuggestion; weeklySetsTarget: number }
  | { kind: 'building'; summary: BuildingTrainingSummary }
  | { kind: 'activity'; activity: TrainingBalanceActivity }
  | { kind: 'easing' };

export function trainingSummaryBlocks(
  summary: ShownTrainingSummary,
  placement: TrainingSummaryPlacement
): TrainingSummaryBlock[] {
  switch (summary.status) {
    case 'scored': {
      const { suggestion, weeklySetsTarget } = summary;
      const withParts = placement === 'card';

      return [
        { kind: 'score', summary },
        ...(withParts || wellCoveredGroups(summary.groups).length > 0
          ? [{ kind: 'details' as const, summary, withParts }]
          : []),
        ...(suggestion ? [{ kind: 'suggestion' as const, suggestion, weeklySetsTarget }] : []),
      ];
    }

    case 'building':
      return [{ kind: 'building', summary }];
    case 'activity':
      return [{ kind: 'activity', activity: summary.activity }];
    case 'easing':
      return [{ kind: 'easing' }];
  }
}
