import { Q } from '@nozbe/watermelondb';

import { HEALTH_SYNC_SCOPE_SETTING_TYPES, type HealthSyncScope } from '@/constants/settings';
import { database } from '@/database';
import type Setting from '@/database/models/Setting';

/**
 * Whether one category (body metrics, nutrition, workouts) may move in one direction.
 *
 * These sit under the master Read/Write health data switches and default to on, so a missing row
 * means "allowed"; only a stored `false` stops the category. That keeps everyone who already turned
 * sync on syncing exactly what they synced before.
 */
export async function isHealthScopeEnabled(scope: HealthSyncScope): Promise<boolean> {
  try {
    const rows = await database
      .get<Setting>('settings')
      .query(
        Q.where('type', HEALTH_SYNC_SCOPE_SETTING_TYPES[scope]),
        Q.where('deleted_at', Q.eq(null))
      )
      .fetch();

    return rows.length === 0 || rows[0].value !== 'false';
  } catch {
    return true;
  }
}
