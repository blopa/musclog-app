import type { WorkoutRamp } from '@/utils/comeback/comebackProgram';
import { counterpartAt, type HistorySet, type RuleLoadStep } from '@/utils/progressionRules';
import { sameLoad } from '@/utils/sameLoad';
import type { StartSetAdjustment } from '@/utils/setAdjustment';
import { deloadedLoad, loadBelow } from '@/utils/setProgression';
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
    const moved = !sameLoad(weightKg, set.weight) || reps !== set.reps;
    changes.push({
      setId: set.id,
      weightKg,
      reps,
      repsInReserve: kind === 'lighter' ? LIGHTER_WEEK_TARGET_RIR : undefined,
      adjustment: moved
        ? {
            cause: kind === 'lighter' ? 'deload' : 'repeat',
            field: sameLoad(weightKg, set.weight) ? 'reps' : 'weight',
            from: sameLoad(weightKg, set.weight) ? set.reps : set.weight,
            to: sameLoad(weightKg, set.weight) ? reps : weightKg,
            plan: { weightKg: set.weight, reps: set.reps },
            last: {
              weightKg: before?.weightKg ?? set.weight,
              reps: before?.reps ?? set.reps,
              averageRepsInReserve: before?.repsInReserve ?? 0,
            },
            now: { weightKg, reps },
            source: 'weekly_review',
          }
        : null,
    });
  }

  return {
    changes,
    dropSetIds: planned.slice(keep).map((set) => set.id),
    workingSetCount: keep,
  };
}

export type StartOverride = { kind: WeekOverrideKind } | { kind: 'comeback'; ramp: WorkoutRamp };

export function resolveStartOverride({
  comeback,
  week,
}: {
  comeback: WorkoutRamp | null;
  week: WeekOverrideKind | null;
}): StartOverride | null {
  if (comeback) {
    return { kind: 'comeback', ramp: comeback };
  }

  return week ? { kind: week } : null;
}

export function planComebackOverride(input: {
  ramp: WorkoutRamp;
  planned: readonly WeekOverrideSet[];
  base: readonly HistorySet[];
  earlier: readonly HistorySet[];
  step: RuleLoadStep;
}): WeekOverridePlan {
  const { ramp, planned, base, earlier, step } = input;
  const keep =
    ramp.maxWorkingSets === null ? planned.length : Math.min(ramp.maxWorkingSets, planned.length);
  const changes: WeekOverrideSetChange[] = [];
  for (const [index, set] of planned.slice(0, keep).entries()) {
    const before = counterpartAt(base, index);
    let weightKg = set.weight;
    if (before && before.weightKg > 0) {
      const eased = loadBelow(before.weightKg, before.weightKg * ramp.loadFactor, step);
      const floor = counterpartAt(earlier, index)?.weightKg ?? 0;
      weightKg = Math.max(eased, floor);
    }

    const moved = !sameLoad(weightKg, set.weight);
    changes.push({
      setId: set.id,
      weightKg,
      reps: set.reps,
      repsInReserve: ramp.targetRir,
      adjustment: moved
        ? {
            cause: 'deload',
            field: 'weight',
            from: set.weight,
            to: weightKg,
            plan: { weightKg: set.weight, reps: set.reps },
            last: {
              weightKg: before?.weightKg ?? set.weight,
              reps: before?.reps ?? set.reps,
              averageRepsInReserve: before?.repsInReserve ?? 0,
            },
            now: { weightKg, reps: set.reps },
            source: 'comeback',
            comeback: {
              week: ramp.week,
              percent: Math.round(ramp.loadFactor * 100),
              targetRir: ramp.targetRir,
            },
          }
        : null,
    });
  }

  return {
    changes,
    dropSetIds: planned.slice(keep).map((set) => set.id),
    workingSetCount: keep,
  };
}
