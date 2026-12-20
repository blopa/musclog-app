import type { MechanicType, MuscleGroup } from '@/database/models/Exercise';
import { trainingRules } from '@/utils/rules/training';
import { isWarmupSet } from '@/utils/workoutSetCompletion';

export const QUICK_COMEBACK_MAX_EXERCISES = trainingRules.shortSession.quickMaxExercises;

export type Candidate = {
  id: string;
  exerciseId: string;
  exerciseOrder: number;
  mechanicType: MechanicType;
  muscleGroup: MuscleGroup;
};

export type TemplateSet = {
  id: string;
  templateExerciseId: string;
  setOrder: number;
  setType?: string;
  restTimeAfter?: number;
};

export type QuickComebackSelection = {
  exerciseIds: string[];
  setIds: string[];
};

export class QuickComebackUnavailableError extends Error {
  constructor() {
    super('This workout has no suitable working sets for a quick comeback.');
    this.name = 'QuickComebackUnavailableError';
  }
}

export function muscleBucket(group: MuscleGroup): string {
  if (['legs', 'quads', 'calves'].includes(group)) {
    return 'legs';
  }

  if (['hamstrings', 'glutes'].includes(group)) {
    return 'posterior';
  }

  if (['arms', 'biceps', 'triceps', 'forearms'].includes(group)) {
    return 'arms';
  }

  return group === 'abs' || group === 'abdomen' ? 'core' : group;
}

/**
 * Select a short session from a template without changing that template.
 * Prefer compound movements, then useful variety, then remaining strength
 * exercises. Preserve template order and the first prescribed warm-up.
 */
export function selectQuickComeback(
  exercises: readonly Candidate[],
  sets: readonly TemplateSet[]
): QuickComebackSelection {
  const ordered = [...exercises].sort((a, b) => a.exerciseOrder - b.exerciseOrder);
  const setsByExercise = new Map<string, TemplateSet[]>();
  for (const set of sets) {
    const group = setsByExercise.get(set.templateExerciseId) ?? [];
    group.push(set);
    setsByExercise.set(set.templateExerciseId, group);
  }

  const eligible = ordered.filter(
    (row) =>
      ['compound', 'isolation', 'other'].includes(row.mechanicType) &&
      row.muscleGroup !== 'cardio' &&
      setsByExercise.get(row.id)?.some((set) => !isWarmupSet(set))
  );
  const picked: Candidate[] = [];
  const seenExercise = new Set<string>();
  const seenMuscle = new Set<string>();

  for (const [compoundOnly, distinctMuscle] of [
    [true, true],
    [true, false],
    [false, true],
    [false, false],
  ]) {
    for (const row of eligible) {
      if (picked.length >= QUICK_COMEBACK_MAX_EXERCISES) {
        break;
      }

      const bucket = muscleBucket(row.muscleGroup);
      if (
        seenExercise.has(row.exerciseId) ||
        (compoundOnly && row.mechanicType !== 'compound') ||
        (distinctMuscle && seenMuscle.has(bucket))
      ) {
        continue;
      }

      picked.push(row);
      seenExercise.add(row.exerciseId);
      seenMuscle.add(bucket);
    }
  }

  picked.sort((a, b) => a.exerciseOrder - b.exerciseOrder);
  const setIds = picked.flatMap((row) => {
    const orderedSets = [...(setsByExercise.get(row.id) ?? [])].sort(
      (a, b) => a.setOrder - b.setOrder
    );
    const working = orderedSets.find((set) => !isWarmupSet(set));
    if (!working) {
      return [];
    }

    const warmup = orderedSets.find((set) => isWarmupSet(set) && set.setOrder < working.setOrder);
    return warmup ? [warmup.id, working.id] : [working.id];
  });

  return { exerciseIds: picked.map((row) => row.id), setIds };
}
