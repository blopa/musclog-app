import type { WorkoutRamp } from '@/utils/comeback/comebackProgram';
import { counterpartAt, type HistorySet, type RuleLoadStep } from '@/utils/progressionRules';
import { progressionRules } from '@/utils/rules/progression';
import { sameLoad } from '@/utils/sameLoad';
import { deloadedLoad, loadBelow, loadStepIsUsable, repsFirstRange } from '@/utils/setProgression';
import type {
  WeekOverridePlan,
  WeekOverrideSet,
  WeekOverrideSetChange,
} from '@/utils/trainingWeekOverride';
import { lighterSetCount } from '@/utils/weeklyTrainingRecommendation';

export type ComebackPerformance = {
  allPrescribedSetsPerformed: boolean;
  hold: boolean;
  recoverySince: number | null;
  lastCompletedAt: number;
  bodyweightRepCeiling?: number;
  toleratedSets: number | null;
};

type SessionEffort = 'ease' | 'repeat' | 'progress';

type SessionDecision = {
  effort: SessionEffort;
  setCount: number;
  targetRir: number;
  topOfRange: boolean;
};

type Load = { weightKg: number; reps: number };

function decideSession(
  ramp: WorkoutRamp,
  planned: readonly WeekOverrideSet[],
  earlier: readonly HistorySet[],
  performance: ComebackPerformance
): SessionDecision {
  const { hold, lastCompletedAt, recoverySince, toleratedSets } = performance;
  const recovering = recoverySince !== null;
  const targetRir = recovering
    ? Math.max(progressionRules.comeback.recoveryTargetRir, ramp.targetRir)
    : ramp.targetRir;
  const trained = earlier.length > 0;
  const hardEffort = earlier.some(
    (set) => set.rirRecorded === true && set.repsInReserve < ramp.targetRir - 1
  );
  const ready =
    trained &&
    performance.allPrescribedSetsPerformed &&
    earlier.every(
      (set, index) =>
        (set.rirRecorded !== true || set.repsInReserve >= targetRir) &&
        set.reps >= (set.prescribedReps ?? planned[set.prescribedIndex ?? index]?.reps ?? set.reps)
    );
  const building = ready && !hold && !recovering && !hardEffort;

  const rampCap =
    ramp.maxWorkingSets === null ? planned.length : Math.min(ramp.maxWorkingSets, planned.length);
  let setCount = recovering ? Math.min(rampCap, lighterSetCount(rampCap)) : rampCap;
  if (trained && hardEffort) {
    setCount = Math.min(setCount, Math.max(1, (toleratedSets ?? setCount) - 1));
  } else if (trained && toleratedSets !== null) {
    setCount = Math.min(setCount, toleratedSets + (building ? 1 : 0));
  }

  const addingSet = trained && toleratedSets !== null && setCount > toleratedSets;
  const untrainedSinceRecovery = recoverySince !== null && lastCompletedAt < recoverySince;
  let effort: SessionEffort = 'repeat';
  if (hardEffort || untrainedSinceRecovery) {
    effort = 'ease';
  } else if (building && !addingSet) {
    effort = 'progress';
  }

  const topOfRange =
    ready &&
    earlier.every((set, index) => {
      const original = planned[set.prescribedIndex ?? index];
      return !!original && set.reps >= repsFirstRange(true, original.reps).maxReps;
    });

  return { effort, setCount, targetRir, topOfRange };
}

function carriedLoad({
  ceiling,
  decision: { effort, topOfRange },
  plannedReps,
  previous,
  step,
}: {
  ceiling: number;
  decision: SessionDecision;
  plannedReps: number;
  previous: HistorySet;
  step: RuleLoadStep;
}): Load {
  const range = repsFirstRange(true, plannedReps);
  const weightKg = Math.min(previous.weightKg, ceiling);
  const reps = Math.min(previous.reps, range.maxReps);

  if (effort === 'ease') {
    return weightKg > 0
      ? { weightKg: deloadedLoad(weightKg, step), reps: Math.min(reps, plannedReps) }
      : { weightKg, reps: Math.min(Math.max(1, reps - 1), plannedReps) };
  }

  if (effort === 'repeat') {
    return { weightKg, reps };
  }

  const next = step.roundLoad(weightKg + step.incrementKg);
  const addsLoad =
    topOfRange &&
    weightKg > 0 &&
    loadStepIsUsable(weightKg, step.incrementKg) &&
    next > weightKg &&
    next <= ceiling &&
    loadStepIsUsable(weightKg, next - weightKg);

  return addsLoad
    ? { weightKg: next, reps: range.minReps }
    : { weightKg, reps: Math.min(range.maxReps, previous.reps + 1) };
}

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

export function planComebackOverride({
  ramp,
  planned,
  base,
  earlier,
  step,
  performance,
}: {
  ramp: WorkoutRamp;
  planned: readonly WeekOverrideSet[];
  base: readonly HistorySet[];
  earlier: readonly HistorySet[];
  step: RuleLoadStep;
  performance: ComebackPerformance;
}): WeekOverridePlan {
  const decision = decideSession(ramp, planned, earlier, performance);
  const { setCount, targetRir } = decision;
  const lightest = earlier.reduce<HistorySet | undefined>(
    (lowest, set) => (!lowest || set.weightKg < lowest.weightKg ? set : lowest),
    undefined
  );

  const changes = planned.slice(0, setCount).map((set, index): WeekOverrideSetChange => {
    const before = counterpartAt(base, index) ?? base[base.length - 1];
    const previous = counterpartAt(earlier, index) ?? lightest;
    const ceiling =
      before && before.weightKg > 0
        ? loadBelow(before.weightKg, before.weightKg * ramp.loadFactor, step)
        : Infinity;
    const load: Load = previous
      ? carriedLoad({ ceiling, decision, plannedReps: set.reps, previous, step })
      : { weightKg: Number.isFinite(ceiling) ? ceiling : set.weight, reps: set.reps };
    const { weightKg } = load;
    const reps = Math.min(load.reps, performance.bodyweightRepCeiling ?? load.reps);

    const field = sameLoad(weightKg, set.weight) ? 'reps' : 'weight';
    const moved = field === 'weight' || reps !== set.reps;
    const reference = previous ?? before;
    return {
      setId: set.id,
      weightKg,
      reps,
      repsInReserve: targetRir,
      adjustment: moved
        ? {
            cause: causeAgainst(reference, weightKg, reps),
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
    dropSetIds: planned.slice(setCount).map((set) => set.id),
    workingSetCount: setCount,
  };
}
