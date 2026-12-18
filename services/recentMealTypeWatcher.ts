import { Q } from '@nozbe/watermelondb';

import { database } from '@/database/database-instance';
import type NutritionLog from '@/database/models/NutritionLog';
import { rememberTrackedLogs } from '@/utils/defaultMealType';
import { handleError } from '@/utils/handleError';

import { HC_SENTINEL_FOOD_SOURCE } from './healthConnectConstants';

const NEWEST_LOGS_READ = 50;

export function watchRecentlyTrackedMealType(): () => void {
  const subscription = database
    .get<NutritionLog>('nutrition_logs')
    .query(
      Q.on('foods', 'source', Q.notEq(HC_SENTINEL_FOOD_SOURCE)),
      Q.where('deleted_at', Q.eq(null)),
      Q.sortBy('created_at', Q.desc),
      Q.take(NEWEST_LOGS_READ)
    )
    .observeWithColumns(['type', 'created_at'])
    .subscribe({
      next: rememberTrackedLogs,
      error: (error) => handleError(error, 'recentMealTypeWatcher', { showSnackbar: false }),
    });

  return () => subscription.unsubscribe();
}
