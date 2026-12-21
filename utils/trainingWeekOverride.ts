import { counterpartAt, type HistorySet, type RuleLoadStep } from '@/utils/progressionRules';
import { sameLoad } from '@/utils/sameLoad';
import type { StartAdjustmentCause, StartSetAdjustment } from '@/utils/setAdjustment';
import { deloadedLoad } from '@/utils/setProgression';
import { LIGHTER_WEEK_TARGET_RIR, lighterSetCount } from '@/utils/weeklyTrainingRecommendation';

export type WeekOverrideKind = 'repeat' | 'lighter';

export type WeekOverrideSet = { id: string; weight: number; reps: number };

export type WeekOverrideSetChange = {
  setId: string;
  weightKg: number;
  reps: number;
  repsInReserve?: number;
  adjustment: StartSetAdjustment | null;
};

export type WeekOverridePlan = {
  changes: WeekOverrideSetChange[];
  dropSetIds: string[];
  workingSetCount: number;
};

export function applyWeekOverride(
  planned: readonly WeekOverrideSet[],
  plan: Pick<WeekOverridePlan, 'changes' | 'dropSetIds'>
): WeekOverrideSet[] {
  const changes = new Map(plan.changes.map((change) => [change.setId, change]));
  const dropped = new Set(plan.dropSetIds);
  return planned
    .filter((set) => !dropped.has(set.id))
    .map((set) => {
      const change = changes.get(set.id);
      return change ? { ...set, weight: change.weightKg, reps: change.reps } : set;
    });
}

export function buildOverrideSetChange({
  set,
  weightKg,
  reps,
  repsInReserve,
  cause,
  reference,
  source,
  comeback,
}: {
  set: WeekOverrideSet;
  weightKg: number;
  reps: number;
  repsInReserve?: number;
  cause: StartAdjustmentCause;
  reference: HistorySet | undefined;
  source: StartSetAdjustment['source'];
  comeback?: StartSetAdjustment['comeback'];
}): WeekOverrideSetChange {
  const field = sameLoad(weightKg, set.weight) ? 'reps' : 'weight';
  const moved = field === 'weight' || reps !== set.reps;
  return {
    setId: set.id,
    weightKg,
    reps,
    repsInReserve,
    adjustment: moved
      ? {
          cause,
          field,
          from: field === 'weight' ? set.weight : set.reps,
          to: field === 'weight' ? weightKg : reps,
          plan: { weightKg: set.weight, reps: set.reps },
          last: {
            weightKg: reference?.weightKg ?? set.weight,
            reps: reference?.reps ?? set.reps,
            averageRepsInReserve: reference?.repsInReserve ?? 0,
          },
          now: { weightKg, reps },
          source,
          ...(comeback ? { comeback } : {}),
        }
      : null,
  };
}

export function planWeekOverride(input: {
  kind: WeekOverrideKind;
  planned: readonly WeekOverrideSet[];
  last: readonly HistorySet[];
  step: RuleLoadStep;
}): WeekOverridePlan {
  const { kind, planned, last, step } = input;
  const keep = kind === 'lighter' ? lighterSetCount(planned.length) : planned.length;
  const changes: WeekOverrideSetChange[] = [];
  for (const [index, set] of planned.slice(0, keep).entries()) {
    const before = counterpartAt(last, index);
    if (kind === 'repeat' && !before) {
      continue;
    }

    const baseWeight = before?.weightKg ?? set.weight;
    let weightKg = baseWeight;
    if (kind === 'lighter') {
      weightKg = baseWeight > 0 ? deloadedLoad(baseWeight, step) : 0;
    }

    const reps = kind === 'lighter' ? set.reps : (before?.reps ?? set.reps);
    changes.push(
      buildOverrideSetChange({
        set,
        weightKg,
        reps,
        repsInReserve: kind === 'lighter' ? LIGHTER_WEEK_TARGET_RIR : undefined,
        cause: kind === 'lighter' ? 'deload' : 'repeat',
        reference: before,
        source: 'weekly_review',
      })
    );
  }

  return {
    changes,
    dropSetIds: planned.slice(keep).map((set) => set.id),
    workingSetCount: keep,
  };
}
