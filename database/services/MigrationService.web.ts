import type { MigrationResult } from './MigrationService';

export class MigrationService {
  private static instance: MigrationService;

  static getInstance(): MigrationService {
    if (!MigrationService.instance) {
      MigrationService.instance = new MigrationService();
    }

    return MigrationService.instance;
  }

  async checkOldDatabaseExists(): Promise<boolean> {
    await new Promise((resolve) => setTimeout(resolve, 100));
    return true;
  }

  async getOldDatabaseTables(): Promise<string[]> {
    await new Promise((resolve) => setTimeout(resolve, 100));
    return [
      'FitnessGoals',
      'UserMetrics',
      'Exercise',
      'Food',
      'Meal',
      'Workout',
      'User',
      'Setting',
    ];
  }

  async getMigrationSummary(): Promise<{
    fitnessGoalsCount: number;
    userMetricsCount: number;
    usersCount: number;
    foodsCount: number;
    nutritionLogsCount: number;
    exercisesCount: number;
    workoutsCount: number;
    workoutLogsCount: number;
    templateSetsCount: number;
    logSetsCount: number;
    tables: string[];
  }> {
    await new Promise((resolve) => setTimeout(resolve, 100));

    return {
      fitnessGoalsCount: 2,
      userMetricsCount: 5,
      usersCount: 1,
      foodsCount: 0,
      nutritionLogsCount: 0,
      exercisesCount: 0,
      workoutsCount: 0,
      workoutLogsCount: 0,
      templateSetsCount: 0,
      logSetsCount: 0,
      tables: [
        'FitnessGoals',
        'UserMetrics',
        'Exercise',
        'Food',
        'Meal',
        'Workout',
        'Set',
        'User',
        'Setting',
      ],
    };
  }

  async migrateAll(): Promise<MigrationResult> {
    await new Promise((resolve) => setTimeout(resolve, 2000));

    const success = Math.random() > 0.1;

    if (success) {
      return {
        success: true,
        fitnessGoals: 2,
        userMetrics: 5,
        users: 1,
        foods: 0,
        nutritionLogs: 0,
        exercises: 0,
        workouts: 0,
        workoutLogs: 0,
        templateSets: 0,
        workoutLogSets: 0,
        details: {
          fitnessGoalsMigrated: 2,
          userMetricsMigrated: 5,
          usersMigrated: 1,
          foodsMigrated: 0,
          nutritionLogsMigrated: 0,
          exercisesMigrated: 0,
          workoutsMigrated: 0,
          workoutLogsMigrated: 0,
          templateSetsMigrated: 0,
          logSetsMigrated: 0,
          errors: [],
        },
      };
    } else {
      return {
        success: false,
        fitnessGoals: 0,
        userMetrics: 0,
        users: 0,
        foods: 0,
        nutritionLogs: 0,
        exercises: 0,
        workouts: 0,
        workoutLogs: 0,
        templateSets: 0,
        workoutLogSets: 0,
        error: 'Mock migration failed for testing purposes',
        details: {
          fitnessGoalsMigrated: 0,
          userMetricsMigrated: 0,
          usersMigrated: 0,
          foodsMigrated: 0,
          nutritionLogsMigrated: 0,
          exercisesMigrated: 0,
          workoutsMigrated: 0,
          workoutLogsMigrated: 0,
          templateSetsMigrated: 0,
          logSetsMigrated: 0,
          errors: ['Mock migration failed for testing purposes'],
        },
      };
    }
  }
}

export const migrationService = MigrationService.getInstance();
