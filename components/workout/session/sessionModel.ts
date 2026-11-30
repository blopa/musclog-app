import type { EnrichedWorkoutLogSet } from '@/database/services/WorkoutService';
import { type GymSnapshot, isBarLoadedEquipment } from '@/utils/gym';
import { platesPerSide } from '@/utils/plateCalculator';
import type { GuidanceState } from '@/utils/progressionProjection';
import {
  parseProgressionRule,
  parseSessionProgressionState,
  type ProgressionRule,
} from '@/utils/progressionRuleSchema';
import { sameLoad } from '@/utils/sameLoad';
import { isStartAdjustment } from '@/utils/setAdjustment';
import { parseSetPrescription, type SetPrescription } from '@/utils/setPrescription';
import { isPlannedWorkoutSet, isWarmupSet } from '@/utils/workoutSetCompletion';

export const GUIDANCE_STATE_KEYS = {
  rule: 'progression.states.rule',
  suggested: 'progression.states.suggested',
  holding: 'progression.states.holding',
  learning: 'progression.states.learning',
  attention: 'progression.states.attention',
} as const satisfies Record<GuidanceState, string>;

export const PROGRESSION_METHOD_KEYS = {
  automatic: 'progression.methods.automatic',
  double_progression: 'progression.methods.double_progression',
  linear: 'progression.methods.linear',
  top_set_backoff: 'progression.methods.top_set_backoff',
  percentage: 'progression.methods.percentage',
} as const satisfies Record<ProgressionRule['type'] | 'automatic', string>;

export type SessionSetRowModel = {
  set: EnrichedWorkoutLogSet;
  workingNumber: number | null;
  prescription: SetPrescription | null;
};

export type SessionBlock = {
  logExerciseId: string;
  exerciseId: string;
  rows: SessionSetRowModel[];
  rule: ProgressionRule | null;
  focus: EnrichedWorkoutLogSet;
  doneCount: number;
  workingCount: number;
};

export function buildSessionBlocks(sets: readonly EnrichedWorkoutLogSet[]): SessionBlock[] {
  const byBlock = new Map<string, EnrichedWorkoutLogSet[]>();
  for (const set of [...sets].sort((a, b) => a.setOrder - b.setOrder)) {
    const rows = byBlock.get(set.logExerciseId) ?? [];
    rows.push(set);
    byBlock.set(set.logExerciseId, rows);
  }

  return [...byBlock.entries()].map(([logExerciseId, blockSets]) => {
    let working = 0;
    const rows = blockSets.map((set) => ({
      set,
      workingNumber: isWarmupSet(set) ? null : ++working,
      prescription: parseSetPrescription(set.prescriptionJson),
    }));
    return {
      logExerciseId,
      exerciseId: blockSets[0].exerciseId,
      rows,
      rule: parseProgressionRule(blockSets[0].progressionJson),
      focus: blockSets.find((set) => set.completionStatus === 'planned') ?? blockSets.at(-1)!,
      doneCount: blockSets.filter((set) => set.completionStatus !== 'planned').length,
      workingCount: working,
    };
  });
}

export function guidanceStateFor(
  block: Pick<SessionBlock, 'rule' | 'rows' | 'focus'>,
  equipment: { equipmentType?: string; gym: GymSnapshot | null }
): GuidanceState {
  if (equipment.gym && isBarLoadedEquipment(equipment.equipmentType) && block.focus.weight > 0) {
    const load = platesPerSide(block.focus.weight, equipment.gym);
    if (load.belowBar || load.remainderKg > 0.05) {
      return 'attention';
    }
  }

  if (block.rule) {
    if (
      block.rule.type === 'percentage' &&
      !parseSessionProgressionState(block.focus.progressionJson)
    ) {
      return 'learning';
    }

    return 'rule';
  }

  if (!block.rows.some((row) => row.prescription?.previous)) {
    return 'learning';
  }

  return block.rows.some(({ prescription }) => prescription && recommendsChange(prescription))
    ? 'suggested'
    : 'holding';
}

const recommendsChange = ({ plan, recommendation }: SetPrescription): boolean =>
  !sameLoad(plan.weightKg, recommendation.weightKg) || plan.reps !== recommendation.reps;

export function canRevertStartAdjustment(block: SessionBlock): boolean {
  return block.rows.some(({ set, prescription }) => {
    if (prescription?.droppedSetIds?.length) {
      return true;
    }

    if (!isPlannedWorkoutSet(set)) {
      return false;
    }

    return (
      prescription?.planRepsInReserve != null ||
      (!!set.adjustment && isStartAdjustment(set.adjustment))
    );
  });
}
