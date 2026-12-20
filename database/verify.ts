import { database } from './database-instance';

export async function verifyDatabaseTables(): Promise<{
  success: boolean;
  missingTables: string[];
  error?: Error;
}> {
  const requiredTables = [
    'exercises',
    'workout_templates',
    'workout_plans',
    'workout_plan_templates',
    'schedules',
    'workout_template_exercises',
    'workout_template_sets',
    'workout_logs',
    'workout_log_exercises',
    'workout_log_sets',
    'foods',
    'food_portions',
    'food_food_portions',
    'supplements',
    'meals',
    'meal_foods',
    'meal_subrecipes',
    'meal_prep_records',
    'nutrition_logs',
    'user_metrics',
    'user_metrics_notes',
    'settings',
    'debug_dump',
    'users',
    'nutrition_goals',
    'weekly_reviews',
    'nutrition_target_periods',
    'nutrition_checkins',
    'menstrual_cycles',
    'cycle_periods',
    'cycle_day_logs',
    'cycle_contexts',
    'chat_messages',
  ];

  const missingTables: string[] = [];

  try {
    for (const tableName of requiredTables) {
      try {
        const collection = database.get(tableName);
        await collection.query().fetch();
      } catch (error) {
        if (error instanceof Error && error.message.includes('no such table')) {
          missingTables.push(tableName);
        } else {
          throw error;
        }
      }
    }

    if (missingTables.length > 0) {
      console.error('[ERROR] Database tables missing:', missingTables);
      console.error(
        '[WARN] FIX: Uninstall the app completely and reinstall to recreate the database.'
      );
      return { success: false, missingTables };
    }

    console.log('[OK] All database tables verified');
    return { success: true, missingTables: [] };
  } catch (error) {
    console.error('[ERROR] Error verifying database tables:', error);
    return { success: false, missingTables, error: error as Error };
  }
}

export async function getDatabaseDiagnostics(): Promise<{
  schemaVersion: number;
  tableCount: number;
  collections: string[];
}> {
  const collections = Object.values(database.collections).map((c) => c.table);

  return {
    schemaVersion: database.schema.version,
    tableCount: collections.length,
    collections,
  };
}
