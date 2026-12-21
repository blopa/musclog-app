import type { WorkoutType } from '@/constants/workoutTypes';
import type { MechanicType, MuscleGroup } from '@/database/models/Exercise';
import { MUSCLE_GROUP_SPLIT, type MuscleGroupSplit } from '@/database/models/muscleGroupFamily';
import { trainingRules } from '@/utils/rules/training';
import { isWarmupSet } from '@/utils/workoutSetCompletion';

export const WORKOUT_TIME_BUDGETS: readonly number[] = trainingRules.shortSession.timeBudgetMinutes;

export type WorkoutSessionVariant = 'quick_comeback' | `adaptive_${number}`;

export type ShortSessionExercise = {
  id: string;
  exerciseId: string;
  exerciseOrder: number;
  mechanicType: MechanicType;
  muscleGroup: MuscleGroup;
};

export type ShortSessionSet = {
  id: string;
  templateExerciseId: string;
  setOrder: number;
  setType?: string;
  restTimeAfter?: number;
};

export type ShortSessionSelection = {
  exerciseIds: string[];
  setIds: string[];
};

export type ShortSession = {
  name: string;
  variant: WorkoutSessionVariant;
  select: (
    exercises: readonly ShortSessionExercise[],
    sets: readonly ShortSessionSet[]
  ) => ShortSessionSelection;
};

export class ShortSessionUnavailableError extends Error {
  constructor() {
    super('This workout has no suitable working sets for a short session.');
    this.name = 'ShortSessionUnavailableError';
  }
}

const SHORTENABLE_WORKOUT_TYPES: readonly string[] = [
  'strength',
  'calisthenics',
  'free',
  'other',
] satisfies WorkoutType[];

export function canShortenWorkout(type: string | undefined): boolean {
  return SHORTENABLE_WORKOUT_TYPES.includes(type ?? 'strength');
}

type Movement = {
  row: ShortSessionExercise;
  warmups: ShortSessionSet[];
  working: ShortSessionSet[];
};

// Compounds first, then one movement per part of the body before a second one for any part.
function prioritizedMovements(
  exercises: readonly ShortSessionExercise[],
  sets: readonly ShortSessionSet[]
): Movement[] {
  const movements = [...exercises]
    .sort((a, b) => a.exerciseOrder - b.exerciseOrder)
    .filter(
      (row) =>
        ['compound', 'isolation', 'other'].includes(row.mechanicType) &&
        row.muscleGroup !== 'cardio'
    )
    .map((row) => {
      const ordered = sets
        .filter((set) => set.templateExerciseId === row.id)
        .sort((a, b) => a.setOrder - b.setOrder);
      return {
        row,
        warmups: ordered.filter(isWarmupSet),
        working: ordered.filter((set) => !isWarmupSet(set)),
      };
    })
    .filter((movement) => movement.working.length > 0);

  const picked: Movement[] = [];
  const covered = new Set<MuscleGroupSplit>();
  for (const compound of [true, false]) {
    const pool = movements.filter(({ row }) => (row.mechanicType === 'compound') === compound);
    for (const distinct of [true, false]) {
      for (const movement of pool) {
        const split = MUSCLE_GROUP_SPLIT[movement.row.muscleGroup];
        if (picked.includes(movement) || (distinct && covered.has(split))) {
          continue;
        }

        picked.push(movement);
        covered.add(split);
      }
    }
  }

  return picked;
}

function selection(
  exercises: readonly ShortSessionExercise[],
  chosen: ReadonlyMap<string, readonly ShortSessionSet[]>
): ShortSessionSelection {
  const exerciseIds = exercises
    .filter((row) => chosen.has(row.id))
    .sort((a, b) => a.exerciseOrder - b.exerciseOrder)
    .map((row) => row.id);

  return {
    exerciseIds,
    setIds: exerciseIds.flatMap((id) =>
      [...(chosen.get(id) ?? [])].sort((a, b) => a.setOrder - b.setOrder).map((set) => set.id)
    ),
  };
}

export function selectQuickSession(
  exercises: readonly ShortSessionExercise[],
  sets: readonly ShortSessionSet[]
): ShortSessionSelection {
  const chosen = new Map<string, ShortSessionSet[]>();
  const taken = new Set<string>();
  for (const { row, warmups, working } of prioritizedMovements(exercises, sets)) {
    if (chosen.size >= trainingRules.shortSession.quickMaxExercises) {
      break;
    }

    if (taken.has(row.exerciseId)) {
      continue;
    }

    const warmup = warmups.find((set) => set.setOrder < working[0].setOrder);
    chosen.set(row.id, warmup ? [warmup, working[0]] : [working[0]]);
    taken.add(row.exerciseId);
  }

  return selection(exercises, chosen);
}

export function selectTimedSession(
  exercises: readonly ShortSessionExercise[],
  sets: readonly ShortSessionSet[],
  minutes: number
): ShortSessionSelection {
  const rules = trainingRules.shortSession;
  const expectedRest = (set: ShortSessionSet, row: ShortSessionExercise) => {
    if (isWarmupSet(set)) {
      return trainingRules.warmup.restSeconds;
    }

    return row.mechanicType === 'compound' ? rules.compoundRestSeconds : rules.isolationRestSeconds;
  };

  const cost = (set: ShortSessionSet, row: ShortSessionExercise) =>
    rules.setExecutionSeconds + Math.max(set.restTimeAfter ?? 0, expectedRest(set, row));

  const movements = prioritizedMovements(exercises, sets);
  const budget = minutes * 60;
  let seconds = rules.preparationSeconds;
  const chosen = new Map<string, ShortSessionSet[]>();
  for (const { row, warmups, working } of movements) {
    const initial = [...warmups, working[0]];
    const needed = rules.setupSeconds + initial.reduce((sum, set) => sum + cost(set, row), 0);
    // Required warm-ups and prescribed rest are never cut to fit; the first movement always stays.
    if (seconds + needed > budget && chosen.size > 0) {
      continue;
    }

    chosen.set(row.id, initial);
    seconds += needed;
  }

  const longest = Math.max(0, ...movements.map((movement) => movement.working.length));
  for (let index = 1; index < longest; index++) {
    for (const { row, working } of movements) {
      const current = chosen.get(row.id);
      const next = working[index];
      if (!current || !next || !current.includes(working[index - 1])) {
        continue;
      }

      if (seconds + cost(next, row) <= budget) {
        current.push(next);
        seconds += cost(next, row);
      }
    }
  }

  return selection(exercises, chosen);
}

type SessionRow = Pick<ShortSessionExercise, 'id' | 'exerciseId' | 'exerciseOrder'> & {
  groupId?: string;
};

export function planSession<TRow extends SessionRow, TSet extends ShortSessionSet>({
  templateName,
  rows,
  exercisesById,
  sets,
  short,
}: {
  templateName: string;
  rows: readonly TRow[];
  exercisesById: ReadonlyMap<string, Pick<ShortSessionExercise, 'mechanicType' | 'muscleGroup'>>;
  sets: readonly TSet[];
  short?: ShortSession;
}) {
  if (!short) {
    return {
      name: templateName,
      variant: undefined,
      exercises: rows.map((row) => ({ row, groupId: row.groupId })),
      sets: sets.map((source) => ({ source, setType: source.setType ?? 'normal' })),
    };
  }

  const candidates = rows.flatMap((row) => {
    const exercise = exercisesById.get(row.exerciseId);
    return exercise
      ? [
          {
            id: row.id,
            exerciseId: row.exerciseId,
            exerciseOrder: row.exerciseOrder,
            mechanicType: exercise.mechanicType,
            muscleGroup: exercise.muscleGroup,
          },
        ]
      : [];
  });
  const { exerciseIds, setIds } = short.select(candidates, sets);
  const exerciseIdSet = new Set(exerciseIds);
  const setIdSet = new Set(setIds);
  const chosenRows = rows.filter((row) => exerciseIdSet.has(row.id));
  const chosenSets = sets.filter((set) => setIdSet.has(set.id));
  if (!chosenRows.length || !chosenSets.length) {
    throw new ShortSessionUnavailableError();
  }

  return {
    name: short.name,
    variant: short.variant,
    exercises: chosenRows.map((row) => ({ row, groupId: undefined })),
    sets: chosenSets.map((source) => ({
      source,
      setType: isWarmupSet(source) ? 'warmup' : 'normal',
    })),
  };
}

export function shortSession(name: string, minutes?: number): ShortSession {
  return minutes === undefined
    ? { name, variant: 'quick_comeback', select: selectQuickSession }
    : {
        name,
        variant: `adaptive_${minutes}`,
        select: (exercises, sets) => selectTimedSession(exercises, sets, minutes),
      };
}
