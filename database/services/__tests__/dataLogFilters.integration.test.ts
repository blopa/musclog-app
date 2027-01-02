jest.mock('@/services/nutritionHealthExport', () => ({
  exportLogsToHealthPlatform: jest.fn(async () => {}),
  removeLogsFromHealthPlatform: jest.fn(async () => {}),
}));
jest.mock('@/utils/widgetEvents', () => ({
  widgetEvents: { emitNutritionWidgetUpdate: jest.fn() },
}));
import '@/database/services/__tests__/cycleTestSetup';

import { DatabaseSync } from 'node:sqlite';
import { Query } from '@nozbe/watermelondb';
import encodeQuery from '@nozbe/watermelondb/adapters/sqlite/encodeQuery';

import { addDays } from 'date-fns';

import { database } from '@/database/database-instance';
import type Exercise from '@/database/models/Exercise';
import Food from '@/database/models/Food';
import { muscleGroupsOfFilters } from '@/database/models/muscleGroupFamily';
import type { MealType } from '@/database/models/NutritionLog';
import WorkoutLog from '@/database/models/WorkoutLog';
import { findFoundationFoodExternalIds } from '@/data/foundationFoodCatalogue';
import { MAX_QUERY_IDS } from '@/database/chunkedQuery';
import { ExerciseService } from '@/database/services/ExerciseService';
import { FoodService } from '@/database/services/FoodService';
import { NutritionService } from '@/database/services/NutritionService';
import { UserMetricService } from '@/database/services/UserMetricService';
import { WorkoutService } from '@/database/services/WorkoutService';
import { localDayStartMs } from '@/utils/calendarDate';
import { resolveDateRange } from '@/utils/dataLogFilters';

const NOW = new Date();

function dayAt(daysAgo: number, hours: number, minutes = 0): Date {
  const day = addDays(NOW, -daysAgo);

  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), hours, minutes);
}

async function createFood(
  name: string,
  { source = 'user', isFavorite = false, externalId }: Partial<Food> & { externalId?: string } = {}
): Promise<Food> {
  return database.write(() =>
    database.get<Food>('foods').create((food) => {
      food.name = name;
      food.source = source;
      food.externalId = externalId;
      food.calories = 100;
      food.protein = 5;
      food.carbs = 10;
      food.fat = 2;
      food.fiber = 1;
      food.micros = {};
      food.isAiGenerated = false;
      food.isFavorite = isFavorite;
      food.createdAt = Date.now();
      food.updatedAt = Date.now();
    })
  );
}

async function setCreatedAt(record: Exercise | Food, createdAt: number) {
  await database.write(() =>
    record.update((row) => {
      row.createdAt = createdAt;
    })
  );
}

async function createWorkoutLog(
  name: string,
  startedAt: number,
  { type, completed = true }: { type?: string; completed?: boolean } = {}
) {
  return database.write(() =>
    database.get<WorkoutLog>('workout_logs').create((log) => {
      log.workoutName = name;
      log.startedAt = startedAt;
      log.completedAt = completed ? startedAt + 3_600_000 : undefined;
      log.type = type;
      log.createdAt = startedAt;
      log.updatedAt = startedAt;
    })
  );
}

async function logMeal(food: Food, date: Date, mealType: MealType) {
  await NutritionService.logFoods([{ foodId: food.id, date, mealType, amount: 100 }]);
}

const dayRangeOf = (preset: '7d' | '30d') => {
  const range = resolveDateRange(preset, NOW)!;

  return { startDayKey: range.startDayKey, endDayKey: range.endDayKey };
};

describe('getNutritionLogsPaginated filters', () => {
  it('keeps only the chosen meal types and pages inside them', async () => {
    const food = await createFood('Oats');
    await logMeal(food, dayAt(0, 8), 'breakfast');
    await logMeal(food, dayAt(1, 8), 'breakfast');
    await logMeal(food, dayAt(2, 8), 'breakfast');
    await logMeal(food, dayAt(0, 13), 'lunch');
    await logMeal(food, dayAt(0, 20), 'dinner');

    const first = await NutritionService.getNutritionLogsPaginated(2, 0, {
      mealTypes: ['breakfast', 'dinner'],
    });
    const second = await NutritionService.getNutritionLogsPaginated(2, 2, {
      mealTypes: ['breakfast', 'dinner'],
    });

    expect(first.map((log) => log.type)).toEqual(['dinner', 'breakfast']);
    expect(second.map((log) => log.type)).toEqual(['breakfast', 'breakfast']);
    expect(
      await NutritionService.getNutritionLogsPaginated(10, 4, { mealTypes: ['dinner'] })
    ).toEqual([]);
  });

  it('trims the overscan of a day range and pages after the trim', async () => {
    const food = await createFood('Rice');
    // Seven days ago at 23:30 is inside the widened SQL window but outside "last 7 days".
    await logMeal(food, dayAt(7, 23, 30), 'dinner');
    await logMeal(food, dayAt(6, 0, 10), 'breakfast');
    await logMeal(food, dayAt(3, 12), 'lunch');
    await logMeal(food, dayAt(0, 9), 'breakfast');
    await logMeal(food, dayAt(20, 12), 'lunch');

    const range = { dayRange: dayRangeOf('7d') };
    const all = await NutritionService.getNutritionLogsPaginated(0, 0, range);
    const firstPage = await NutritionService.getNutritionLogsPaginated(2, 0, range);
    const secondPage = await NutritionService.getNutritionLogsPaginated(2, 2, range);
    const thirdPage = await NutritionService.getNutritionLogsPaginated(2, 4, range);

    expect(all).toHaveLength(3);
    expect(firstPage.map((log) => log.id)).toEqual(all.slice(0, 2).map((log) => log.id));
    expect(secondPage.map((log) => log.id)).toEqual(all.slice(2).map((log) => log.id));
    expect(thirdPage).toEqual([]);
  });

  it('is unchanged without filters', async () => {
    const food = await createFood('Egg');
    await logMeal(food, dayAt(40, 8), 'breakfast');
    await logMeal(food, dayAt(0, 8), 'breakfast');

    expect(await NutritionService.getNutritionLogsPaginated(10, 0)).toHaveLength(2);
    expect(await NutritionService.getNutritionLogsPaginated(1, 1)).toHaveLength(1);
  });
});

describe('getFoodsPaginated filters', () => {
  it('filters by source and favourites', async () => {
    await createFood('Home bread', { source: 'user' });
    await createFood('Scanned yogurt', { source: 'openfood', isFavorite: true });
    await createFood('USDA apple', { source: 'usda' });

    const bySource = await FoodService.getFoodsPaginated(20, 0, { sources: ['user', 'usda'] });
    const favourites = await FoodService.getFoodsPaginated(20, 0, { favoritesOnly: true });

    expect(bySource.map((food) => food.name).sort()).toEqual(['Home bread', 'USDA apple']);
    expect(favourites.map((food) => food.name)).toEqual(['Scanned yogurt']);
  });

  it('searches names in the query, including non-ASCII text and wildcard characters', async () => {
    await createFood('Pão de queijo');
    await createFood('Молоко 3,2%');
    await createFood('Oat milk');

    const names = async (searchTerm: string) =>
      (await FoodService.getFoodsPaginated(20, 0, { searchTerm })).map((food) => food.name);

    expect(await names('queijo')).toEqual(['Pão de queijo']);
    expect(await names('Молоко')).toEqual(['Молоко 3,2%']);
    expect(await names('milk')).toEqual(['Oat milk']);
    expect(await names('%')).toHaveLength(3);
    expect(await names('zzz')).toEqual([]);
  });

  it('searches English foundation names beyond the ID cap with filters and paging', async () => {
    const ids = findFoundationFoodExternalIds('e', { locale: 'en-us' });
    const externalId = ids[MAX_QUERY_IDS];
    const secondExternalId = ids[MAX_QUERY_IDS + 1];
    expect(externalId).toBeDefined();
    expect(secondExternalId).toBeDefined();
    const foundation = await createFood('Каша', {
      source: 'foundation',
      externalId,
      isFavorite: true,
    });
    await setCreatedAt(foundation, 2000);
    const secondFoundation = await createFood('Каша 2', {
      source: 'foundation',
      externalId: secondExternalId,
    });
    await setCreatedAt(secondFoundation, 1000);
    await createFood('Жир', { source: 'foundation', externalId: 'unknown-id' });
    await createFood('Duplicate non-foundation', { source: 'user', externalId });
    await createFood('Unrelated favorite', { source: 'user', isFavorite: true });

    const found = await FoodService.getFoodsPaginated(1, 0, {
      searchTerm: 'e',
      favoritesOnly: true,
      sources: ['foundation'],
    });
    const secondPage = await FoodService.getFoodsPaginated(1, 1, {
      searchTerm: 'e',
      sources: ['foundation'],
    });

    expect(found.map((food) => food.id)).toEqual([foundation.id]);
    expect(secondPage.map((food) => food.id)).toEqual([secondFoundation.id]);
  });

  it('pages the filtered list beyond the first page', async () => {
    for (let index = 0; index < 5; index += 1) {
      await setCreatedAt(await createFood(`Snack ${index}`, { source: 'user' }), 1000 + index);
    }

    await createFood('Other', { source: 'usda' });

    const page = await FoodService.getFoodsPaginated(2, 4, { sources: ['user'] });

    expect(page.map((food) => food.name)).toEqual(['Snack 0']);
  });
});

describe('getExercisesPaginatedFiltered for the data list', () => {
  it('filters by source and muscle group, newest first', async () => {
    const older = await ExerciseService.createExercise(
      'Cable fly',
      '',
      'chest',
      'cable',
      'isolation',
      1,
      undefined,
      'user'
    );
    const newer = await ExerciseService.createExercise(
      'Floor press',
      '',
      'chest',
      'barbell',
      'compound',
      1,
      undefined,
      'user'
    );
    const other = await ExerciseService.createExercise(
      'Pull up',
      '',
      'back',
      'bodyweight',
      'compound',
      1,
      undefined,
      'user'
    );
    await setCreatedAt(older, 1000);
    await setCreatedAt(newer, 2000);
    await setCreatedAt(other, 3000);

    const chest = await ExerciseService.getExercisesPaginatedFiltered(20, 0, {
      muscleGroups: ['chest'],
      sources: ['user'],
      order: 'newest',
    });
    const catalogueOnly = await ExerciseService.getExercisesPaginatedFiltered(20, 0, {
      sources: ['app'],
      order: 'newest',
    });

    expect(chest.map((exercise) => exercise.name)).toEqual(['Floor press', 'Cable fly']);
    expect(catalogueOnly).toEqual([]);
  });

  it('finds every stored name of a muscle group chip, the catalogue abdomen included', async () => {
    for (const [name, muscleGroup] of [
      ['Crunch', 'abdomen'],
      ['Sit up', 'abs'],
      ['Plank', 'core'],
      ['Squat', 'legs'],
    ] as const) {
      await ExerciseService.createExercise(
        name,
        '',
        muscleGroup,
        'bodyweight',
        'compound',
        1,
        undefined,
        'user'
      );
    }

    const core = await ExerciseService.getExercisesPaginatedFiltered(20, 0, {
      muscleGroups: muscleGroupsOfFilters(['core']),
    });

    expect(core.map((exercise) => exercise.name).sort()).toEqual(['Crunch', 'Plank', 'Sit up']);
  });

  it('searches names with non-ASCII text inside the query', async () => {
    await ExerciseService.createExercise(
      'Жим лёжа',
      '',
      'chest',
      'barbell',
      'compound',
      1,
      undefined,
      'user'
    );
    await ExerciseService.createExercise(
      'Pull up',
      '',
      'back',
      'bodyweight',
      'compound',
      1,
      undefined,
      'user'
    );

    const found = await ExerciseService.getExercisesPaginatedFiltered(20, 0, {
      searchTerm: 'жим',
      order: 'newest',
    });

    expect(found.map((exercise) => exercise.name)).toEqual(['Жим лёжа']);
  });
});

describe('SQLite name search case behavior', () => {
  it('matches mixed-case Cyrillic food and workout names across pages', async () => {
    const food = await createFood('МоЛоКо');
    const newerNonmatch = await createFood('Масло');
    await setCreatedAt(newerNonmatch, Date.now() + 10_000);
    const uppercaseAccented = await createFood('PÃO');
    await createFood('PÃES');
    const workout = await createWorkoutLog('Жим', NOW.getTime());
    await createWorkoutLog('Жест', NOW.getTime() + 1);

    const sqlite = new DatabaseSync(':memory:');
    sqlite.exec(`
      CREATE TABLE foods (id TEXT, _status TEXT, deleted_at INTEGER, name TEXT, source TEXT,
        external_id TEXT, is_favorite INTEGER, created_at INTEGER);
      CREATE TABLE workout_logs (id TEXT, _status TEXT, deleted_at INTEGER, workout_name TEXT,
        started_at INTEGER, completed_at INTEGER, type TEXT, created_at INTEGER);
    `);
    const foods = sqlite.prepare(
      'INSERT INTO foods (id, _status, deleted_at, name, source, external_id, is_favorite, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    );
    for (const row of await database.get<Food>('foods').query().fetch()) {
      foods.run(
        row.id,
        'created',
        null,
        row.name,
        row.source,
        row.externalId ?? null,
        +row.isFavorite,
        row.createdAt
      );
    }
    const workouts = sqlite.prepare(
      'INSERT INTO workout_logs (id, _status, deleted_at, workout_name, started_at, completed_at, type, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    );
    for (const row of await database.get<WorkoutLog>('workout_logs').query().fetch()) {
      workouts.run(
        row.id,
        'created',
        null,
        row.workoutName,
        row.startedAt,
        row.completedAt ?? null,
        row.type ?? null,
        row.createdAt
      );
    }

    const fetch = jest.spyOn(Query.prototype, 'fetch').mockImplementation(async function () {
      const { table } = this.serialize();
      const [sql, args] = encodeQuery(this.serialize());
      const ids = sqlite
        .prepare(sql)
        .all(...args)
        .map((row: { id: string }) => row.id);
      return Promise.all(ids.map((id) => database.get(table).find(id)));
    });

    try {
      expect(
        (await FoodService.getFoodsPaginated(1, 0, { searchTerm: 'молоко' })).map((row) => row.id)
      ).toEqual([food.id]);
      expect(await FoodService.getFoodsPaginated(1, 1, { searchTerm: 'молоко' })).toEqual([]);
      expect(
        (await FoodService.getFoodsPaginated(1, 0, { searchTerm: 'pão' })).map((row) => row.id)
      ).toEqual([uppercaseAccented.id]);
      expect(await FoodService.getFoodsPaginated(1, 1, { searchTerm: 'pão' })).toEqual([]);
      expect(
        (await WorkoutService.getWorkoutHistory(undefined, 1, 0, { searchTerm: 'жИМ' })).map(
          (row) => row.id
        )
      ).toEqual([workout.id]);
      expect(
        await WorkoutService.getWorkoutHistory(undefined, 1, 1, { searchTerm: 'жИМ' })
      ).toEqual([]);
    } finally {
      fetch.mockRestore();
      sqlite.close();
    }
  });
});

describe('getWorkoutHistory filters', () => {
  it('filters by type, name and date range, paging inside the result', async () => {
    const day = (daysAgo: number) => localDayStartMs(addDays(NOW, -daysAgo)) + 3_600_000 * 10;
    await createWorkoutLog('Push day', day(1), { type: 'strength' });
    await createWorkoutLog('Pull day', day(2), { type: 'strength' });
    await createWorkoutLog('Easy run', day(3), { type: 'cardio' });
    await createWorkoutLog('Push day', day(40), { type: 'strength' });
    await createWorkoutLog('Unfinished push', day(0), { type: 'strength', completed: false });

    const strength = await WorkoutService.getWorkoutHistory(undefined, 10, 0, {
      types: ['strength'],
    });
    const searched = await WorkoutService.getWorkoutHistory(undefined, 10, 0, {
      searchTerm: 'push',
    });
    const range = resolveDateRange('30d', NOW)!;
    const recent = await WorkoutService.getWorkoutHistory(
      { startDate: range.startDate, endDate: range.endDate },
      2,
      0,
      { searchTerm: '' }
    );
    const recentSecondPage = await WorkoutService.getWorkoutHistory(
      { startDate: range.startDate, endDate: range.endDate },
      2,
      2
    );

    expect(strength.map((log) => log.workoutName)).toEqual(['Push day', 'Pull day', 'Push day']);
    expect(searched).toHaveLength(2);
    expect(recent.map((log) => log.workoutName)).toEqual(['Push day', 'Pull day']);
    expect(recentSecondPage.map((log) => log.workoutName)).toEqual(['Easy run']);
  });
});

describe('getMetricsHistory range + paging', () => {
  it('applies date range and limit/offset together without losing whole-range callers', async () => {
    for (const [daysAgo, weight] of [
      [0, 80],
      [2, 81],
      [4, 82],
      [20, 85],
    ]) {
      await UserMetricService.createMetric({
        type: 'weight',
        value: weight,
        unit: 'kg',
        date: dayAt(daysAgo, 9).getTime(),
      });
    }

    const range = resolveDateRange('7d', NOW)!;
    const dateRange = { startDate: range.startDate, endDate: range.endDate };

    const wholeRange = await UserMetricService.getMetricsHistory('weight', dateRange);
    const firstPage = await UserMetricService.getMetricsHistory('weight', dateRange, 2, 0);
    const secondPage = await UserMetricService.getMetricsHistory('weight', dateRange, 2, 2);
    const thirdPage = await UserMetricService.getMetricsHistory('weight', dateRange, 2, 4);

    expect(wholeRange).toHaveLength(3);
    expect(firstPage.map((m) => m.id)).toEqual(wholeRange.slice(0, 2).map((m) => m.id));
    expect(secondPage.map((m) => m.id)).toEqual(wholeRange.slice(2, 3).map((m) => m.id));
    expect(thirdPage).toEqual([]);
  });
});
