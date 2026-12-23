import type { BackupFileMeta } from '@/database/preMigrationBackup';
let backups: BackupFileMeta[] = [
  {
    uri: 'storybook://backup-1.json',
    createdAt: '2026-12-20T12:00:00.000Z',
    fromVersion: 1,
    toVersion: 2,
    format: 'json',
    reason: 'schema-migration',
  },
  {
    uri: 'storybook://backup-2.json',
    createdAt: '2026-12-19T13:00:00.000Z',
    fromVersion: 1,
    toVersion: 1,
    format: 'json',
    reason: 'pre-restore',
  },
];
export async function getStoredBackups() {
  return backups.map((backup) => ({ ...backup }));
}

export async function deleteBackup(uri: string) {
  backups = backups.filter((backup) => backup.uri !== uri);
}

export async function getWebBackupContent() {
  return '{}';
}

export async function writePortableBackup() {
  return 'storybook://backup.json';
}

export async function runWebPreMigrationBackupIfNeeded() {}

export async function createPreRestoreBackup() {}

export async function createPreExerciseCatalogueBackup() {
  return 'storybook://exercise-backup.json';
}

export async function createPreCycleEncryptionBackup() {
  return 'storybook://cycle-backup.json';
}

export function registerPreMigrationDbBackup() {}

export async function waitForPreMigrationBackup() {}

export async function exportPortableRecoveryPoint(uri: string) {
  return uri;
}
