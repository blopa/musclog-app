import { Q } from '@nozbe/watermelondb';
import { endOfDay, startOfDay } from 'date-fns';

import { database } from '@/database/database-instance';
import { dayRangeClauses } from '@/database/dayKeyQuery';
import type Exercise from '@/database/models/Exercise';
import type NutritionLog from '@/database/models/NutritionLog';
import type UserMetric from '@/database/models/UserMetric';
import type WorkoutLog from '@/database/models/WorkoutLog';
import { fetchMapByIds } from '@/database/queryByIds';
import { toWorkoutLogSetSnapshot } from '@/database/workoutLogSetSnapshot';
import { fetchCompletedSetHistory } from '@/database/workoutSetHistory';
import { nutritionHeatmapDays, nutritionMealEntries } from '@/utils/activityHeatmapData';
import { utcDayKeyFromLocalDate } from '@/utils/calendarDate';
import { foodDayKeyRange } from '@/utils/foodDay';
import { storedWeightToKg } from '@/utils/unitConversion';
import { isWorkingSet } from '@/utils/workoutSetCompletion';
import {
  findPersonalRecords,
  type PersonalRecordSession,
} from '@/utils/yearInReview/personalRecords';
import type {
  YearInReviewInput,
  YearNutritionTotalsInput,
  YearSetInput,
  YearWorkoutInput,
} from '@/utils/yearInReview/types';

export interface YearInReviewLoadOptions {
  includeWeight: boolean;
}

const NUTRITION_LOGS_PER_SLICE = 50;

const TIMELESS_IMPORT_SOURCES = new Set(['fitnotes', 'fitnotes2', 'pasted']);

function yearBounds(year: number): {
  readStart: number;
  readEnd: number;
  yearStart: Date;
  yearEnd: Date;
} {
  const yearStart = new Date(year, 0, 1);
  const yearEnd = new Date(year, 11, 31);

  return {
    readStart: startOfDay(new Date(year - 1, 11, 31)).getTime(),
    readEnd: endOfDay(new Date(year + 1, 0, 1)).getTime(),
    yearStart,
    yearEnd,
  };
}

const NO_WEIGH_INS: Promise<Pick<YearInReviewInput, 'firstWeighIn' | 'lastWeighIn'>> =
  Promise.resolve({ firstWeighIn: null, lastWeighIn: null });

type LoggedSet = {
  exerciseId: string;
  equipmentType: string | undefined;
  repsInReserve: number | undefined;
  set: YearSetInput;
};

function importFlags(log: WorkoutLog): { durationKnown: boolean; timeKnown: boolean } {
  const source = log.importSource;
  return {
    durationKnown: !(source && log.completedAt === log.startedAt),
    timeKnown: !(source && TIMELESS_IMPORT_SOURCES.has(source)),
  };
}

export class YearInReviewRepository {
  static async hasCompletedSession(year: number): Promise<boolean> {
    const { readStart, readEnd } = yearBounds(year);
    const rows = await database
      .get<WorkoutLog>('workout_logs')
      .query(
        Q.where('completed_at', Q.notEq(null)),
        Q.where('deleted_at', Q.eq(null)),
        Q.where('started_at', Q.gte(readStart)),
        Q.where('started_at', Q.lte(readEnd)),
        Q.take(1)
      )
      .fetch();

    return rows.length > 0;
  }

  static async load(
    year: number,
    options: YearInReviewLoadOptions = { includeWeight: true }
  ): Promise<YearInReviewInput> {
    const { readStart, readEnd, yearStart, yearEnd } = yearBounds(year);

    const [workoutData, nutritionData, weighIns] = await Promise.all([
      YearInReviewRepository.readWorkouts(readStart, readEnd),
      YearInReviewRepository.readNutrition(yearStart, yearEnd),
      options.includeWeight
        ? YearInReviewRepository.readWeighIns(yearStart, yearEnd)
        : NO_WEIGH_INS,
    ]);

    return { year, ...workoutData, ...nutritionData, ...weighIns };
  }

  private static async readWorkouts(
    readStart: number,
    readEnd: number
  ): Promise<Pick<YearInReviewInput, 'workouts' | 'personalRecords'>> {
    const { logs, logExercises, sets } = await fetchCompletedSetHistory({
      startedTo: readEnd,
      oldestFirst: true,
    });
    const logExerciseById = new Map(logExercises.map((le) => [le.id, le]));
    const exercises = await fetchMapByIds<Exercise>('exercises', 'id', [
      ...new Set(logExercises.map((le) => le.exerciseId)),
    ]);

    const setsByLog = new Map<string, LoggedSet[]>();
    for (const row of sets) {
      const snapshot = toWorkoutLogSetSnapshot(row);
      const logExercise = logExerciseById.get(snapshot.logExerciseId);
      if (!logExercise) {
        continue;
      }

      const exercise = exercises.get(logExercise.exerciseId);
      const entry: LoggedSet = {
        exerciseId: logExercise.exerciseId,
        equipmentType: exercise?.equipmentType,
        repsInReserve: snapshot.repsInReserve,
        set: {
          exerciseId: logExercise.exerciseId,
          exerciseName: exercise?.name ?? '',
          weightKg: snapshot.weight,
          reps: snapshot.reps,
          isWorkingSet: isWorkingSet(snapshot),
        },
      };

      const list = setsByLog.get(logExercise.workoutLogId) ?? [];
      list.push(entry);
      setsByLog.set(logExercise.workoutLogId, list);
    }

    const allSessions: PersonalRecordSession[] = [];
    const workouts: YearWorkoutInput[] = [];

    for (const log of logs) {
      const entries = setsByLog.get(log.id) ?? [];
      const completedAt = log.completedAt ?? log.startedAt;
      const working = entries.filter((entry) => entry.set.isWorkingSet);

      allSessions.push({
        achievedAt: completedAt,
        sets: working.map((entry) => ({
          exerciseId: entry.exerciseId,
          equipmentType: entry.equipmentType,
          weightKg: entry.set.weightKg,
          reps: entry.set.reps,
          repsInReserve: entry.repsInReserve,
        })),
      });

      if (log.startedAt < readStart) {
        continue;
      }

      const { durationKnown, timeKnown } = importFlags(log);
      workouts.push({
        id: log.id,
        name: log.workoutName,
        startedAt: log.startedAt,
        completedAt: log.completedAt ?? null,
        timezone: log.timezone ?? null,
        isCardio: log.type === 'cardio',
        timeKnown,
        durationKnown,
        sets: entries.map((entry) => entry.set),
      });
    }

    return { workouts, personalRecords: findPersonalRecords(allSessions) };
  }

  private static async readNutrition(
    yearStart: Date,
    yearEnd: Date
  ): Promise<Pick<YearInReviewInput, 'nutritionDays' | 'mealEntries' | 'nutritionTotals'>> {
    const foodLogs = await YearInReviewRepository.readFoodLogs(yearStart, yearEnd);

    return {
      nutritionDays: nutritionHeatmapDays(foodLogs).map((day) => ({
        day: day.date,
        meals: day.value,
      })),
      mealEntries: nutritionMealEntries(foodLogs),
      nutritionTotals: await YearInReviewRepository.sumMacros(foodLogs),
    };
  }

  private static async readFoodLogs(yearStart: Date, yearEnd: Date): Promise<NutritionLog[]> {
    const range = foodDayKeyRange(
      utcDayKeyFromLocalDate(yearStart),
      utcDayKeyFromLocalDate(yearEnd)
    );
    const logs = await database
      .get<NutritionLog>('nutrition_logs')
      .query(Q.where('deleted_at', Q.eq(null)), ...dayRangeClauses(range))
      .fetch();

    return range.filterRecords(logs);
  }

  private static async sumMacros(
    logs: readonly NutritionLog[]
  ): Promise<YearNutritionTotalsInput | null> {
    if (logs.length === 0) {
      return null;
    }

    const totals = { proteinG: 0, carbsG: 0, fatG: 0 };
    for (let index = 0; index < logs.length; index++) {
      const { protein, carbs, fat } = await logs[index].getMacroGrams();
      totals.proteinG += protein;
      totals.carbsG += carbs;
      totals.fatG += fat;

      if ((index + 1) % NUTRITION_LOGS_PER_SLICE === 0) {
        await new Promise<void>((resolve) => setTimeout(resolve, 0));
      }
    }

    return totals;
  }

  private static async readWeighIns(
    yearStart: Date,
    yearEnd: Date
  ): Promise<Pick<YearInReviewInput, 'firstWeighIn' | 'lastWeighIn'>> {
    const inYear = database
      .get<UserMetric>('user_metrics')
      .query(
        Q.where('type', 'weight'),
        Q.where('deleted_at', Q.eq(null)),
        Q.where('date', Q.gte(yearStart.getTime())),
        Q.where('date', Q.lte(endOfDay(yearEnd).getTime()))
      );

    const [[first], [last]] = await Promise.all([
      inYear.extend(Q.sortBy('date', Q.asc), Q.take(1)).fetch(),
      inYear.extend(Q.sortBy('date', Q.desc), Q.take(1)).fetch(),
    ]);

    return {
      firstWeighIn: first ? await toWeighIn(first) : null,
      lastWeighIn: last ? await toWeighIn(last) : null,
    };
  }
}

async function toWeighIn(metric: UserMetric): Promise<{ date: number; weightKg: number }> {
  const decrypted = await metric.getDecrypted();
  return { date: metric.date, weightKg: storedWeightToKg(decrypted.value, decrypted.unit) };
}
