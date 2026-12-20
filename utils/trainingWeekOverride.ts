import type { WorkoutRamp } from '@/utils/comeback/comebackProgram';
import { counterpartAt, type HistorySet, type RuleLoadStep } from '@/utils/progressionRules';
import { progressionRules } from '@/utils/rules/progression';
import { sameLoad } from '@/utils/sameLoad';
import type { StartSetAdjustment } from '@/utils/setAdjustment';
import { deloadedLoad, loadBelow, loadStepIsUsable, repsFirstRange } from '@/utils/setProgression';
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

export type ComebackPerformance = {
  allPrescribedSetsPerformed: boolean;
  hold: boolean;
  recovery: boolean;
  deloadForRecovery: boolean;
  bodyweightRepCeiling?: number;
  toleratedSets?: number | null;
};

function causeAgainst(reference: HistorySet | undefined, weightKg: number, reps: number) {
  if (!reference) {
    return 'repeat';
  }

  if (
    weightKg < reference.weightKg ||
    (sameLoad(weightKg, reference.weightKg) && reps < reference.reps)
  ) {
    return 'deload';
  }

  return weightKg > reference.weightKg || reps > reference.reps ? 'progression' : 'repeat';
}

type ComebackOverrideInput = {
  ramp: WorkoutRamp;
  planned: readonly WeekOverrideSet[];
  base: readonly HistorySet[];
  earlier: readonly HistorySet[];
  step: RuleLoadStep;
  performance?: ComebackPerformance;
};

function planAdaptiveComebackOverride(
  input: ComebackOverrideInput,
  performance: ComebackPerformance
): WeekOverridePlan {
  const { ramp, planned, base, earlier, step } = input;
  const targetRir = performance.recovery
    ? Math.max(progressionRules.comeback.recoveryTargetRir, ramp.targetRir)
    : ramp.targetRir;
  const rated = earlier.filter((set) => set.rirRecorded === true);
  const hardEffort = rated.some((set) => set.repsInReserve < ramp.targetRir - 1);
  const ready =
    earlier.length > 0 &&
    performance.allPrescribedSetsPerformed &&
    earlier.every(
      (set, index) =>
        (set.rirRecorded !== true || set.repsInReserve >= targetRir) &&
        set.reps >= (set.prescribedReps ?? planned[set.prescribedIndex ?? index]?.reps ?? set.reps)
    );
  const canProgress = ready && !performance.hold && !performance.recovery && !hardEffort;
  const rampCap =
    ramp.maxWorkingSets === null ? planned.length : Math.min(ramp.maxWorkingSets, planned.length);
  let keep = rampCap;
  if (performance.recovery) {
    keep = Math.min(keep, lighterSetCount(keep));
  }

  const tolerated =
    performance.toleratedSets === undefined ? earlier.length : performance.toleratedSets;
  if (earlier.length && hardEffort) {
    keep = Math.min(keep, Math.max(1, (tolerated ?? keep) - 1));
  } else if (earlier.length && tolerated !== null) {
    keep = Math.min(keep, tolerated + (canProgress ? 1 : 0));
  }

  const addingSet = earlier.length > 0 && tolerated !== null && keep > tolerated;
  const atTop =
    ready &&
    earlier.every((set, index) => {
      const original = planned[set.prescribedIndex ?? index];
      return !!original && set.reps >= repsFirstRange(true, original.reps).maxReps;
    });
  const fallback = earlier.reduce<HistorySet | undefined>(
    (lowest, set) => (!lowest || set.weightKg < lowest.weightKg ? set : lowest),
    undefined
  );

  const changes = planned.slice(0, keep).map((set, index): WeekOverrideSetChange => {
    const before = counterpartAt(base, index) ?? base[base.length - 1];
    const previous = counterpartAt(earlier, index) ?? fallback;
    const ceiling =
      before && before.weightKg > 0
        ? loadBelow(before.weightKg, before.weightKg * ramp.loadFactor, step)
        : Infinity;
    const unstarted = Number.isFinite(ceiling) ? ceiling : set.weight;
    let weightKg = previous ? Math.min(previous.weightKg, ceiling) : unstarted;
    let reps = set.reps;
    const mustEase = hardEffort || performance.deloadForRecovery;
    if (previous) {
      const range = repsFirstRange(true, set.reps);
      reps = Math.min(previous.reps, range.maxReps);
      if (mustEase) {
        if (weightKg > 0) {
          weightKg = deloadedLoad(weightKg, step);
        } else {
          reps = Math.max(1, reps - 1);
        }

        reps = Math.min(reps, set.reps);
      } else if (canProgress && !addingSet) {
        const next = step.roundLoad(weightKg + step.incrementKg);
        const addWeight =
          atTop &&
          weightKg > 0 &&
          loadStepIsUsable(weightKg, step.incrementKg) &&
          next > weightKg &&
          next <= ceiling &&
          loadStepIsUsable(weightKg, next - weightKg);
        if (addWeight) {
          weightKg = next;
          reps = range.minReps;
        } else {
          reps = Math.min(range.maxReps, previous.reps + 1);
        }
      }
    }

    if (performance.bodyweightRepCeiling !== undefined) {
      reps = Math.min(reps, performance.bodyweightRepCeiling);
    }

    const field = sameLoad(weightKg, set.weight) ? 'reps' : 'weight';
    const moved = field === 'weight' || reps !== set.reps;
    const reference = previous ?? before;
    const cause = causeAgainst(reference, weightKg, reps);
    return {
      setId: set.id,
      weightKg,
      reps,
      repsInReserve: targetRir,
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
            source: 'comeback',
            comeback: {
              week: ramp.week,
              percent: Math.round(
                before && before.weightKg > 0
                  ? (weightKg / before.weightKg) * 100
                  : ramp.loadFactor * 100
              ),
              targetRir,
            },
          }
        : null,
    };
  });

  return {
    changes,
    dropSetIds: planned.slice(keep).map((set) => set.id),
    workingSetCount: keep,
  };
}

export function planComebackOverride(input: {
  ramp: WorkoutRamp;
  planned: readonly WeekOverrideSet[];
  base: readonly HistorySet[];
  earlier: readonly HistorySet[];
  step: RuleLoadStep;
  performance?: ComebackPerformance;
}): WeekOverridePlan {
  if (input.performance) {
    return planAdaptiveComebackOverride(input, input.performance);
  }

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
