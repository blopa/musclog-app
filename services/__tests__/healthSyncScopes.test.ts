import '@/database/services/__tests__/cycleTestSetup';

import { HEALTH_SYNC_SCOPE_SETTING_TYPES } from '@/constants/settings';
import { database } from '@/database/database-instance';
import type Setting from '@/database/models/Setting';
import { isHealthScopeEnabled } from '@/services/healthSyncScopes';

describe('isHealthScopeEnabled', () => {
  beforeEach(async () => {
    await database.write(async () => {
      await database.unsafeResetDatabase();
    });
  });

  it('defaults to true when no setting row exists', async () => {
    expect(await isHealthScopeEnabled('readHealthBodyMetrics')).toBe(true);
    expect(await isHealthScopeEnabled('writeHealthWorkouts')).toBe(true);
  });

  it('returns false only when the setting row is explicitly false', async () => {
    await database.write(async () => {
      await database.get<Setting>('settings').create((record) => {
        record.type = HEALTH_SYNC_SCOPE_SETTING_TYPES.writeHealthBodyMetrics as Setting['type'];
        record.value = 'false';
        record.createdAt = Date.now();
        record.updatedAt = Date.now();
      });
      await database.get<Setting>('settings').create((record) => {
        record.type = HEALTH_SYNC_SCOPE_SETTING_TYPES.readHealthNutrition as Setting['type'];
        record.value = 'true';
        record.createdAt = Date.now();
        record.updatedAt = Date.now();
      });
    });

    expect(await isHealthScopeEnabled('writeHealthBodyMetrics')).toBe(false);
    expect(await isHealthScopeEnabled('readHealthNutrition')).toBe(true);
  });
});
