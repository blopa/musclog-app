import type { SchemaMigrations } from '@nozbe/watermelondb/Schema/migrations';
import { documentDirectory } from 'expo-file-system/legacy';
import { openDatabaseSync, type SQLiteDatabase } from 'expo-sqlite';

import { DATABASE_NAME } from '@/constants/database';
import { timestampSlug } from '@/utils/timestampSlug';

import { wdbDir } from './dbPath';
import { pendingMigrationsCanTouchExistingData } from './migrationSafety';
import { registerPreMigrationDbBackup } from './preMigrationBackup';

/**
 * Pre-adapter pre-migration capture (native only).
 *
 * This module is the ONLY place allowed to open musclog.db with expo-sqlite,
 * and it is imported solely by adapter.ts at module-eval time — before
 * WatermelonDB opens the file. That ordering is what makes the raw connection
 * safe: once WatermelonDB is live, closing a second SQLite library's connection
 * unlinks the WAL beneath it and loses subsequent commits on process kill (see
 * wmdbRaw.ts). Keeping this open/read/close out of preMigrationBackup.ts (which
 * holds runtime paths) makes that invariant structural — the runtime backup
 * module imports no expo-sqlite at all.
 *
 * The snapshot itself is a raw `VACUUM INTO` copy of musclog.db — one consistent
 * standalone file (the WAL is folded in, so a session that was killed with
 * uncheckpointed commits is still captured correctly) written synchronously
 * through this same connection before the adapter opens. That is near-instant
 * versus reading every row and serialising it to JSON, which is why upgrade boots
 * used to stall for minutes. The JSON conversion is deferred to restore time.
 */

const sqlQuote = (value: string): string => `'${value.replace(/'/g, "''")}'`;

function captureDbSnapshotSync(db: SQLiteDatabase, fromVersion: number, toVersion: number): void {
  if (!documentDirectory) {
    console.warn(
      '[PreMigrationBackup] Documents directory unavailable — skipping pre-migration snapshot'
    );
    return;
  }

  const backupUri = `${documentDirectory}${timestampSlug()}-pre-migration-v${fromVersion}-to-v${toVersion}.db`;
  const backupPath = backupUri.replace(/^file:\/\//, '');
  db.execSync(`VACUUM INTO ${sqlQuote(backupPath)}`);
  // eslint-disable-next-line @typescript-eslint/no-floating-promises
  registerPreMigrationDbBackup(backupUri, fromVersion, toVersion);
}

export function preparePreMigrationBackupBeforeAdapter(
  toVersion: number,
  migrations: SchemaMigrations
): number | null {
  let db: SQLiteDatabase | null = null;
  try {
    db = openDatabaseSync(`${DATABASE_NAME}.db`, undefined, wdbDir());
    const result = db.getFirstSync<{ user_version: number }>('PRAGMA user_version');
    const fromVersion = result?.user_version ?? null;

    if (
      fromVersion != null &&
      fromVersion > 0 &&
      fromVersion < toVersion &&
      pendingMigrationsCanTouchExistingData(migrations, fromVersion, toVersion)
    ) {
      captureDbSnapshotSync(db, fromVersion, toVersion);
    }

    return fromVersion;
  } catch (error) {
    console.warn('[PreMigrationBackup] Failed to inspect database before adapter init:', error);
    return null;
  } finally {
    try {
      db?.closeSync();
    } catch {}
  }
}
