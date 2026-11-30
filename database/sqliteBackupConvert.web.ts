import type { BackupFileMeta } from './preMigrationBackup';

export type SqliteBackupRef = Pick<BackupFileMeta, 'uri' | 'fromVersion' | 'asyncStorageUri'>;

export async function convertSqliteBackupToJson(_backup: SqliteBackupRef): Promise<string> {
  throw new Error('SQLite backup snapshots are not supported on web');
}

export async function exportSqliteBackupAsJsonFile(_backup: SqliteBackupRef): Promise<string> {
  throw new Error('SQLite backup snapshots are not supported on web');
}
