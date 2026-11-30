import type { WorkoutAutonomy } from '@/constants/settings';
import { type ProgressionRule } from '@/utils/progressionRuleSchema';
import { parseSetPrescription } from '@/utils/setPrescription';
import {
  isPerformedWorkoutSet,
  isPlannedWorkoutSet,
  isWarmupSet,
  type WorkoutSetCompletionState,
  type WorkoutSetCompletionStatus,
  type WorkoutSetTypeState,
} from '@/utils/workoutSetCompletion';

export type RetargetableSet = WorkoutSetCompletionState &
  WorkoutSetTypeState & {
    id: string;
    setOrder: number;
    prescriptionJson?: string | null;
  };

export type RetargetPlan<S extends RetargetableSet> = {
  previous: S;
  previousIsTopSet: boolean;
  targets: S[];
};

export function selectRetargets<S extends RetargetableSet>({
  set,
  status,
  siblings,
  rule,
  autonomy,
}: {
  set: S;
  status: WorkoutSetCompletionStatus;
  siblings: readonly S[];
  rule: ProgressionRule | null;
  autonomy: WorkoutAutonomy;
}): RetargetPlan<S> | null {
  if (status === 'planned' || isWarmupSet(set) || (autonomy === 'manual' && !rule)) {
    return null;
  }

  const resolvedAs = (row: S) => (row.id === set.id ? status : row.completionStatus);
  const performedBefore = siblings.filter(
    (row) => row.setOrder < set.setOrder && isPerformedWorkoutSet(row)
  );
  const previous = status === 'performed' ? set : performedBefore.at(-1);
  if (!previous) {
    return null;
  }

  const top = siblings[0];
  const previousIsTopSet =
    rule?.type === 'top_set_backoff' && !!top && resolvedAs(top) === 'performed';
  const unfinished = siblings.filter(
    (row) => row.id !== set.id && row.setOrder > set.setOrder && isPlannedWorkoutSet(row)
  );
  const targets = (previousIsTopSet ? unfinished : unfinished.slice(0, 1)).filter(
    (row) => !parseSetPrescription(row.prescriptionJson)?.override
  );
  if (targets.length === 0) {
    return null;
  }

  return { previous: previousIsTopSet ? top : previous, previousIsTopSet, targets };
}
