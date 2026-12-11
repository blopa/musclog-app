import '@/database/services/__tests__/cycleTestSetup';

import { database } from '@/database/database-instance';
import Exercise from '@/database/models/Exercise';
import WorkoutLog from '@/database/models/WorkoutLog';
import WorkoutLogExercise from '@/database/models/WorkoutLogExercise';
import { ExerciseService } from '@/database/services/ExerciseService';
import { MS_PER_SOLAR_DAY } from '@/utils/calendarDate';
import { trainingRules } from '@/utils/rules/training';
import type { WorkoutSetCompletionStatus } from '@/utils/workoutSetCompletion';

const { lookbackDays } = trainingRules.frequentExercises;
const NEWEST = new Date(2026, 10, 20, 12, 0).getTime();
const HOUR_MS = 60 * 60 * 1000;

async function createExercise(name: string, source: 'app' | 'user' = 'user'): Promise<Exercise> {
  return database.write(() =>
    database.get<Exercise>('exercises').create((exercise) => {
      exercise.name = name;
      exercise.description = '';
      exercise.muscleGroup = 'chest';
      exercise.equipmentType = 'barbell';
      exercise.mechanicType = 'compound';
      exercise.source = source;
      exercise.loadMultiplier = 1;
      exercise.createdAt = NEWEST;
      exercise.updatedAt = NEWEST;
    })
  );
}

async function createLog({
  startedAt = NEWEST,
  completed = true,
}: { startedAt?: number; completed?: boolean } = {}): Promise<WorkoutLog> {
  return database.write(() =>
    database.get<WorkoutLog>('workout_logs').create((log) => {
      log.templateId = 'template-test';
      log.workoutName = 'Session';
      log.startedAt = startedAt;
      log.completedAt = completed ? startedAt + HOUR_MS : undefined;
      log.exhaustionLevel = 0;
      log.workoutScore = 0;
      log.createdAt = startedAt;
      log.updatedAt = startedAt;
    })
  );
}

async function addBlock(
  log: WorkoutLog,
  exercise: Exercise,
  setStatuses: WorkoutSetCompletionStatus[]
): Promise<WorkoutLogExercise> {
  return database.write(async () => {
    const block = await database.get<WorkoutLogExercise>('workout_log_exercises').create((row) => {
      row.workoutLogId = log.id;
      row.exerciseId = exercise.id;
      row.exerciseOrder = 0;
      row.createdAt = log.startedAt;
      row.updatedAt = log.startedAt;
    });
    for (const [index, status] of setStatuses.entries()) {
      await database.get('workout_log_sets').create((set) => {
        set.logExerciseId = block.id;
        set.reps = 10;
        set.weight = 50;
        set.restTimeAfter = 60;
        set.repsInReserve = 2;
        set.completionStatus = status;
        set.setType = 'normal';
        set.setOrder = index;
        set.createdAt = log.startedAt;
        set.updatedAt = log.startedAt;
      });
    }
    return block;
  });
}

async function doneOn(log: WorkoutLog, exercise: Exercise): Promise<void> {
  await addBlock(log, exercise, ['performed']);
}

async function softDeleteExercise(exercise: Exercise): Promise<void> {
  await database.write(() =>
    exercise.update((record) => {
      record.deletedAt = NEWEST;
      record.updatedAt = NEWEST;
    })
  );
}

function daysBefore(days: number): number {
  return NEWEST - days * MS_PER_SOLAR_DAY;
}

const names = (exercises: Exercise[]) => exercises.map((exercise) => exercise.name);

beforeEach(async () => {
  await database.write(() => database.unsafeResetDatabase());
});

describe('ExerciseService.getFrequentlyUsedExercises', () => {
  it('ranks exercises by how many finished workouts they appear in', async () => {
    const squat = await createExercise('Squat');
    const bench = await createExercise('Bench');
    const row = await createExercise('Row');

    await doneOn(await createLog({ startedAt: daysBefore(0) }), squat);
    await doneOn(await createLog({ startedAt: daysBefore(1) }), squat);
    await doneOn(await createLog({ startedAt: daysBefore(2) }), squat);
    await doneOn(await createLog({ startedAt: daysBefore(3) }), bench);
    await doneOn(await createLog({ startedAt: daysBefore(4) }), bench);
    await doneOn(await createLog({ startedAt: daysBefore(5) }), row);

    expect(names(await ExerciseService.getFrequentlyUsedExercises(3))).toEqual([
      'Squat',
      'Bench',
      'Row',
    ]);
  });

  it('counts two blocks of one exercise in the same workout as a single session', async () => {
    const swapped = await createExercise('Swapped');
    const repeated = await createExercise('Repeated');

    const sameWorkout = await createLog({ startedAt: daysBefore(0) });
    await doneOn(sameWorkout, swapped);
    await doneOn(sameWorkout, swapped);
    await doneOn(await createLog({ startedAt: daysBefore(1) }), repeated);
    await doneOn(await createLog({ startedAt: daysBefore(2) }), repeated);

    expect(names(await ExerciseService.getFrequentlyUsedExercises(1))).toEqual(['Repeated']);
  });

  it('ignores workouts that were never finished and soft-deleted workouts', async () => {
    const ghost = await createExercise('Ghost');
    const real = await createExercise('Real');

    const unfinished = await createLog({ startedAt: daysBefore(-1), completed: false });
    await doneOn(unfinished, ghost);
    await doneOn(await createLog({ startedAt: daysBefore(0) }), real);
    const deleted = await createLog({ startedAt: daysBefore(1) });
    await doneOn(deleted, ghost);
    await doneOn(await createLog({ startedAt: daysBefore(2) }), ghost);
    await deleted.markAsDeleted();

    expect(names(await ExerciseService.getFrequentlyUsedExercises(1))).toEqual(['Real']);
  });

  it('ignores a soft-deleted block', async () => {
    const hidden = await createExercise('Hidden');
    const used = await createExercise('Used');

    const first = await addBlock(await createLog({ startedAt: daysBefore(0) }), hidden, [
      'performed',
    ]);
    await first.markAsDeleted();
    await doneOn(await createLog({ startedAt: daysBefore(2) }), used);

    expect(names(await ExerciseService.getFrequentlyUsedExercises(1))).toEqual(['Used']);
  });

  it('counts a block only when at least one of its sets was performed', async () => {
    const skippedOnly = await createExercise('Skipped only');
    const performedOnce = await createExercise('Performed once');

    for (const days of [0, 1, 2]) {
      await addBlock(await createLog({ startedAt: daysBefore(days) }), skippedOnly, [
        'planned',
        'skipped',
      ]);
    }
    await addBlock(await createLog({ startedAt: daysBefore(3) }), performedOnce, [
      'planned',
      'performed',
    ]);

    expect(names(await ExerciseService.getFrequentlyUsedExercises(1))).toEqual(['Performed once']);
  });

  it('ignores sessions older than the lookback window from the newest finished workout', async () => {
    const anchor = await createExercise('Anchor');
    const inside = await createExercise('Inside');
    const outside = await createExercise('Outside');

    await doneOn(await createLog({ startedAt: daysBefore(0) }), anchor);
    await doneOn(await createLog({ startedAt: daysBefore(lookbackDays - 10) }), inside);
    for (const days of [1, 2, 3]) {
      await doneOn(await createLog({ startedAt: daysBefore(lookbackDays + days) }), outside);
    }

    expect(names(await ExerciseService.getFrequentlyUsedExercises(2))).toEqual([
      'Anchor',
      'Inside',
    ]);
  });

  it('still ranks a lapsed lifter by anchoring the window on their newest workout', async () => {
    const lapsedNewest = NEWEST - 200 * MS_PER_SOLAR_DAY;
    const squat = await createExercise('Squat');
    const deadlift = await createExercise('Deadlift');

    await doneOn(await createLog({ startedAt: lapsedNewest }), squat);
    await doneOn(await createLog({ startedAt: lapsedNewest - MS_PER_SOLAR_DAY }), squat);
    await doneOn(await createLog({ startedAt: lapsedNewest - 2 * MS_PER_SOLAR_DAY }), deadlift);

    expect(names(await ExerciseService.getFrequentlyUsedExercises(1))).toEqual(['Squat']);
  });

  it('weights recent sessions above older ones inside the lookback window', async () => {
    const recentlyTwice = await createExercise('Recently twice');
    const oftenButOld = await createExercise('Often but old');
    const edge = lookbackDays - 2;

    await doneOn(await createLog({ startedAt: daysBefore(0) }), recentlyTwice);
    await doneOn(await createLog({ startedAt: daysBefore(3) }), recentlyTwice);
    await doneOn(await createLog({ startedAt: daysBefore(edge) }), oftenButOld);
    await doneOn(await createLog({ startedAt: daysBefore(edge + 1) }), oftenButOld);
    await doneOn(await createLog({ startedAt: daysBefore(edge + 2) }), oftenButOld);

    expect(names(await ExerciseService.getFrequentlyUsedExercises(2))).toEqual([
      'Recently twice',
      'Often but old',
    ]);
  });

  it('skips soft-deleted exercises and returns the limit from further down the ranking', async () => {
    const top1 = await createExercise('Top 1');
    const top2 = await createExercise('Top 2');
    const third = await createExercise('Third');
    const fourth = await createExercise('Fourth');

    for (const days of [0, 1, 2, 3]) {
      await doneOn(await createLog({ startedAt: daysBefore(days) }), top1);
    }
    for (const days of [4, 5, 6]) {
      await doneOn(await createLog({ startedAt: daysBefore(days) }), top2);
    }
    for (const days of [7, 8]) {
      await doneOn(await createLog({ startedAt: daysBefore(days) }), third);
    }
    await doneOn(await createLog({ startedAt: daysBefore(9) }), fourth);

    await softDeleteExercise(top1);
    await softDeleteExercise(top2);

    expect(names(await ExerciseService.getFrequentlyUsedExercises(2))).toEqual(['Third', 'Fourth']);
  });

  it('lists only exercises that have history, even when that is fewer than the limit', async () => {
    const used = await createExercise('Used');
    await createExercise('Spare A');
    await createExercise('Spare B');
    await createExercise('Spare C');
    await doneOn(await createLog({ startedAt: daysBefore(0) }), used);

    expect(names(await ExerciseService.getFrequentlyUsedExercises(3))).toEqual(['Used']);
  });

  it('returns nothing when there is no workout history or the limit is zero', async () => {
    await createExercise('One');
    await createExercise('Two');
    await createExercise('Three');
    await createExercise('Four');
    await softDeleteExercise(await createExercise('Gone'));

    expect(await ExerciseService.getFrequentlyUsedExercises(3)).toEqual([]);
    expect(await ExerciseService.getFrequentlyUsedExercises(0)).toEqual([]);
  });
});
