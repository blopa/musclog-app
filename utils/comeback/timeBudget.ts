import {
  type Candidate,
  muscleBucket,
  type QuickComebackSelection,
  type TemplateSet,
} from '@/utils/comeback/quickComeback';
import { trainingRules } from '@/utils/rules/training';
import { isWarmupSet } from '@/utils/workoutSetCompletion';

export const WORKOUT_TIME_BUDGETS = [10, 20, 30] as const;
export type WorkoutTimeBudget = (typeof WORKOUT_TIME_BUDGETS)[number];
export type WorkoutSessionVariant =
  'quick_comeback' | 'adaptive_10' | 'adaptive_20' | 'adaptive_30';

export function selectTimeBudget(
  exercises: readonly Candidate[],
  sets: readonly TemplateSet[],
  minutes: WorkoutTimeBudget
): QuickComebackSelection & { estimatedSeconds: number } {
  const groups = exercises
    .filter(
      (row) =>
        ['compound', 'isolation', 'other'].includes(row.mechanicType) &&
        row.muscleGroup !== 'cardio'
    )
    .map((row) => {
      const ordered = sets
        .filter((s) => s.templateExerciseId === row.id)
        .sort((a, b) => a.setOrder - b.setOrder);
      return {
        row,
        warmups: ordered.filter(isWarmupSet),
        working: ordered.filter((s) => !isWarmupSet(s)),
      };
    })
    .filter((group) => group.working.length > 0)
    .sort(
      (a, b) =>
        Number(b.row.mechanicType === 'compound') - Number(a.row.mechanicType === 'compound') ||
        a.row.exerciseOrder - b.row.exerciseOrder
    );

  // Keep the intended split: never add movements outside the selected template.
  const prioritized: typeof groups = [];
  const buckets = new Set<string>();
  for (const compound of [true, false]) {
    const pool = groups.filter((g) => (g.row.mechanicType === 'compound') === compound);
    for (const distinct of [true, false]) {
      for (const group of pool) {
        const bucket = muscleBucket(group.row.muscleGroup);
        if (prioritized.includes(group) || (distinct && buckets.has(bucket))) {
          continue;
        }

        prioritized.push(group);
        buckets.add(bucket);
      }
    }
  }

  const budget = minutes * 60;
  let estimatedSeconds = trainingRules.shortSession.preparationSeconds;
  const chosen = new Map<string, TemplateSet[]>();
  const expectedRest = (s: TemplateSet, row: Candidate) => {
    if (isWarmupSet(s)) {
      return trainingRules.warmup.restSeconds;
    }

    return row.mechanicType === 'compound'
      ? trainingRules.shortSession.compoundRestSeconds
      : trainingRules.shortSession.isolationRestSeconds;
  };

  const cost = (s: TemplateSet, row: Candidate) =>
    trainingRules.shortSession.setExecutionSeconds +
    Math.max(s.restTimeAfter ?? 0, expectedRest(s, row));

  for (const group of prioritized) {
    const initial = [...group.warmups, group.working[0]];
    const seconds =
      trainingRules.shortSession.setupSeconds +
      initial.reduce((sum, s) => sum + cost(s, group.row), 0);
    // Never strip required warmups or compress prescribed rest to fit a clock.
    if (estimatedSeconds + seconds > budget && chosen.size > 0) {
      continue;
    }

    if (estimatedSeconds + seconds > budget && chosen.size === 0) {
      // Preserve a viable first movement even if the estimate exceeds the budget.
      chosen.set(group.row.id, initial);
      estimatedSeconds += seconds;
      break;
    }

    chosen.set(group.row.id, initial);
    estimatedSeconds += seconds;
  }

  for (let index = 1; index < Math.max(0, ...prioritized.map((g) => g.working.length)); index++) {
    for (const group of prioritized) {
      const current = chosen.get(group.row.id);
      const next = group.working[index];
      if (!current || !next || !current.includes(group.working[index - 1])) {
        continue;
      }

      const seconds = cost(next, group.row);
      if (estimatedSeconds + seconds <= budget) {
        current.push(next);
        estimatedSeconds += seconds;
      }
    }
  }

  const exerciseIds = exercises
    .filter((row) => chosen.has(row.id))
    .sort((a, b) => a.exerciseOrder - b.exerciseOrder)
    .map((row) => row.id);
  return {
    exerciseIds,
    setIds: exerciseIds.flatMap((id) =>
      (chosen.get(id) ?? []).sort((a, b) => a.setOrder - b.setOrder).map((s) => s.id)
    ),
    estimatedSeconds: exerciseIds.length ? estimatedSeconds : 0,
  };
}
