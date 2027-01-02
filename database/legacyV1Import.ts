import { Q } from '@nozbe/watermelondb';
import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';

import { SETTINGS } from '@/constants/settingDefinitions';
import { leaveCloud } from '@/services/cloud/leaveCloud';
import { reloadApp } from '@/utils/app';
import {
  legacyCreateTableSql,
  legacyInsertSql,
  type LegacyV1Dump,
  type LegacyV1TablePlan,
  planLegacyV1Tables,
} from '@/utils/legacyV1Backup';
import { resetWidgets } from '@/widgets/resetWidgets';

import { database } from './database-instance';
import { updateNutritionLogCountBaseline } from './dbDurability';
import { waitForBootMigrations } from './dbReady';
import { markImportedProfileOnboarded } from './importCurrentUser';
import type User from './models/User';
import { createPreRestoreBackup } from './preMigrationBackup';
import { seedDatabaseContents } from './seeders/prod';
import { MigrationService } from './services/MigrationService';
import { SettingsService } from './services/SettingsService';

// Not `withExclusiveTransactionAsync`: it runs on a second connection, and a second
// connection to `:memory:` is a separate, empty database. Nothing else uses this
// connection, so the ordering it protects against cannot happen here.
async function loadLegacyTables(source: SQLiteDatabase, plans: LegacyV1TablePlan[]) {
  await source.withTransactionAsync(async () => {
    for (const plan of plans) {
      await source.execAsync(legacyCreateTableSql(plan));
      if (plan.rows.length === 0) {
        continue;
      }

      const statement = await source.prepareAsync(legacyInsertSql(plan));
      try {
        for (const row of plan.rows) {
          await statement.executeAsync(row);
        }
      } finally {
        await statement.finalizeAsync();
      }
    }
  });
}

export async function restoreLegacyV1Database(dump: LegacyV1Dump): Promise<void> {
  const source = await openDatabaseAsync(':memory:');

  try {
    await loadLegacyTables(source, planLegacyV1Tables(dump));
    const migrationService = new MigrationService({ database: source, valuesEncrypted: false });

    const units = await SettingsService.get(SETTINGS.units);
    const language = await SettingsService.get(SETTINGS.language);

    // A reset under a running boot migration throws (see docs/FIXES.md).
    await waitForBootMigrations();
    await createPreRestoreBackup();
    await leaveCloud();

    await database.write(async () => {
      await database.unsafeResetDatabase();
    });

    const result = await seedDatabaseContents(migrationService);
    if (!result?.success) {
      throw new Error(`Musclog 1.x backup import failed: ${result?.error ?? 'no 1.x data found'}`);
    }

    await SettingsService.set(SETTINGS.units, units);
    await SettingsService.set(SETTINGS.language, language);

    const users = await database
      .get<User>('users')
      .query(Q.where('deleted_at', Q.eq(null)), Q.take(1))
      .fetch();
    await markImportedProfileOnboarded(users[0]?.syncId ?? null);

    await updateNutritionLogCountBaseline();
  } finally {
    await source.closeAsync();
  }

  await resetWidgets();
  await reloadApp();
}
