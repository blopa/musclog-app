import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  cacheDirectory,
  deleteAsync,
  documentDirectory,
  readAsStringAsync,
  writeAsStringAsync,
} from 'expo-file-system/legacy';

import { PRE_MIGRATION_BACKUPS_KEY } from '@/constants/exportImport';
import { timestampSlug } from '@/utils/timestampSlug';

const PRE_MIGRATION_BACKUPS_MAX_FILES = 3;

export type BackupFileMeta = {
  uri: string;
  createdAt: string;
  fromVersion: number | null;
  toVersion: number | null;
  reason?: 'schema-migration' | 'pre-restore' | 'exercise-catalogue' | 'cycle-encryption';
  format?: 'json' | 'sqlite';
  asyncStorageUri?: string;
};

const formatVersion = (value: number | null): string => (value == null ? 'unknown' : String(value));

async function reportBackupError(error: unknown, context: string): Promise<void> {
  try {
    const { handleError } = await import('../utils/handleError');
    handleError(error, context);
  } catch {}
}

export async function getWebBackupContent(_hash: string): Promise<null | string> {
  return null;
}

export async function getStoredBackups(): Promise<BackupFileMeta[]> {
  try {
    const raw = await AsyncStorage.getItem(PRE_MIGRATION_BACKUPS_KEY);
    const parsed = raw ? JSON.parse(raw) : null;

    if (!Array.isArray(parsed)) {
      return [];
    }

    return parsed.filter(
      (item): item is BackupFileMeta =>
        item !== null &&
        typeof item === 'object' &&
        typeof (item as Record<string, unknown>).uri === 'string' &&
        typeof (item as Record<string, unknown>).createdAt === 'string' &&
        ((item as Record<string, unknown>).asyncStorageUri === undefined ||
          typeof (item as Record<string, unknown>).asyncStorageUri === 'string')
    );
  } catch {
    return [];
  }
}

const writeStoredBackups = (backups: BackupFileMeta[]) =>
  AsyncStorage.setItem(PRE_MIGRATION_BACKUPS_KEY, JSON.stringify(backups));

const safeDelete = async (uri: string) => {
  try {
    await deleteAsync(uri, { idempotent: true });
  } catch (error) {
    console.error(`[PreMigrationBackup] Failed to delete file ${uri}:`, error);
  }
};

async function deleteBackupFiles(file: BackupFileMeta): Promise<void> {
  await safeDelete(file.uri);
  if (file.asyncStorageUri) {
    await safeDelete(file.asyncStorageUri);
  }
}

export async function deleteBackup(uri: string): Promise<void> {
  const backups = await getStoredBackups();
  const backup = backups.find((b) => b.uri === uri);
  await writeStoredBackups(backups.filter((b) => b.uri !== uri));
  await (backup ? deleteBackupFiles(backup) : safeDelete(uri));
}

async function commitStoredBackups(backups: BackupFileMeta[]): Promise<BackupFileMeta[]> {
  const keep = backups.slice(0, PRE_MIGRATION_BACKUPS_MAX_FILES);
  const remove = backups.slice(PRE_MIGRATION_BACKUPS_MAX_FILES);

  await writeStoredBackups(keep);
  await Promise.all(remove.map(deleteBackupFiles));
  return keep;
}

export async function writePortableBackup(
  backup: BackupFileMeta,
  backupJson: string
): Promise<void> {
  const existing = await getStoredBackups();
  const wasAlreadyIndexed = existing.some((entry) => entry.uri === backup.uri);

  await writeAsStringAsync(backup.uri, backupJson);
  try {
    await commitStoredBackups([backup, ...existing.filter((entry) => entry.uri !== backup.uri)]);
  } catch (error) {
    if (!wasAlreadyIndexed) {
      await safeDelete(backup.uri);
    }

    throw error;
  }
}

async function executeBackup(
  nameInfix: string,
  reason: BackupFileMeta['reason'],
  fromVersion: number | null = null,
  toVersion: number | null = null,
  jsonString?: string
): Promise<string> {
  // The documents directory, never the cache: the system empties the cache when space runs low,
  // and a safety copy that can vanish is not one.
  if (!documentDirectory) {
    throw new Error('Documents directory is not available');
  }

  const backupJson = jsonString ?? (await createLiveBackupJson());
  const createdAtDate = new Date();
  const createdAt = createdAtDate.toISOString();
  const uri = `${documentDirectory}${timestampSlug(createdAtDate)}-${nameInfix}.json`;
  await writePortableBackup(
    { uri, createdAt, fromVersion, toVersion, format: 'json', reason },
    backupJson
  );

  return uri;
}

async function createLiveBackupJson(): Promise<string> {
  const { dumpDatabase } = await import('./exportDb');
  return dumpDatabase(undefined, { keepCycleCiphertext: true });
}

export async function runWebPreMigrationBackupIfNeeded(): Promise<void> {}

export async function createPreRestoreBackup(): Promise<void> {
  try {
    const uri = await executeBackup('pre-restore', 'pre-restore');
    console.log(`[PreRestoreBackup] Created: ${uri}`);
  } catch (error) {
    console.error('[PreRestoreBackup] Failed to create backup:', error);
    await reportBackupError(error, 'database.preRestoreBackup');
    throw error;
  }
}

export async function createPreExerciseCatalogueBackup(): Promise<string> {
  try {
    const uri = await executeBackup('pre-exercise-catalogue', 'exercise-catalogue');
    console.log(`[PreExerciseCatalogueBackup] Created: ${uri}`);
    return uri;
  } catch (error) {
    console.error('[PreExerciseCatalogueBackup] Failed to create backup:', error);
    await reportBackupError(error, 'database.preExerciseCatalogueBackup');
    throw error;
  }
}

export async function createPreCycleEncryptionBackup(): Promise<string> {
  try {
    const uri = await executeBackup('pre-cycle-encryption', 'cycle-encryption');
    console.log(`[PreCycleEncryptionBackup] Created: ${uri}`);
    return uri;
  } catch (error) {
    console.error('[PreCycleEncryptionBackup] Failed to create backup:', error);
    await reportBackupError(error, 'database.preCycleEncryptionBackup');
    throw error;
  }
}

let inFlightBackup: Promise<void> | null = null;
let completedBackupSignature: string | null = null;

function asyncStorageSidecarUriFor(dbSnapshotUri: string): string {
  return dbSnapshotUri.endsWith('.db')
    ? dbSnapshotUri.slice(0, -'.db'.length) + '.async-storage.json'
    : `${dbSnapshotUri}.async-storage.json`;
}

async function writeAsyncStorageSnapshotSidecar(dbSnapshotUri: string): Promise<string> {
  const { captureAsyncStorageDump } = await import('./asyncStorageBackup');
  const snapshot = await captureAsyncStorageDump();
  const uri = asyncStorageSidecarUriFor(dbSnapshotUri);
  await writeAsStringAsync(uri, JSON.stringify(snapshot));
  return uri;
}

export function registerPreMigrationDbBackup(
  uri: string,
  fromVersion: number,
  toVersion: number
): Promise<void> {
  const signature = `${formatVersion(fromVersion)}->${formatVersion(toVersion)}`;

  if (completedBackupSignature === signature) {
    return Promise.resolve();
  }

  if (inFlightBackup) {
    return inFlightBackup;
  }

  async function performRegister() {
    const createdAt = new Date().toISOString();
    let asyncStorageUri: string | undefined;
    try {
      asyncStorageUri = await writeAsyncStorageSnapshotSidecar(uri);
    } catch (error) {
      console.error('[PreMigrationBackup] Failed to write AsyncStorage sidecar:', error);
      await reportBackupError(error, 'database.preMigrationBackup.asyncStorageSidecar');
    }

    const meta: BackupFileMeta = {
      uri,
      createdAt,
      fromVersion,
      toVersion,
      reason: 'schema-migration',
      format: 'sqlite',
      asyncStorageUri,
    };

    const existing = await getStoredBackups();
    try {
      await commitStoredBackups([meta, ...existing.filter((backup) => backup.uri !== uri)]);
    } catch (error) {
      await deleteBackupFiles(meta);
      throw error;
    }

    completedBackupSignature = signature;
    console.log(`[PreMigrationBackup] Created (sqlite snapshot): ${uri}`);
  }

  inFlightBackup = performRegister()
    .catch((error) => {
      console.error('[PreMigrationBackup] Failed to register backup:', error);
      void reportBackupError(error, 'database.preMigrationBackup');
    })
    .finally(() => {
      inFlightBackup = null;
    });

  return inFlightBackup;
}

export function waitForPreMigrationBackup(): Promise<void> {
  return inFlightBackup ?? Promise.resolve();
}

export async function exportPortableRecoveryPoint(uri: string): Promise<string> {
  if (!cacheDirectory) {
    throw new Error('Cache directory is not available');
  }

  const { decryptCyclePayloadsInDump } = await import('./exportDbCore');
  const portable = await decryptCyclePayloadsInDump(await readAsStringAsync(uri));
  const out = `${cacheDirectory}portable-${uri.split('/').pop() ?? 'backup.json'}`;
  await writeAsStringAsync(out, portable);
  return out;
}
