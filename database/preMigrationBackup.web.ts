/**
 * Web-specific pre-migration backup (platform override of preMigrationBackup.ts).
 *
 * On web the LokiJS adapter has no migrationEvents hooks, so we detect a version
 * bump by comparing a localStorage version marker against CURRENT_DATABASE_VERSION.
 * When a bump is found we dump the full database, store the content under a SHA-256
 * hash key in `webBackupPayloadStore` (IndexedDB — localStorage is far too small for a
 * database dump), and keep a small metadata index in localStorage so LocalBackupsModal
 * can list, export, restore, and delete entries.
 *
 * LokiJS schema migrations only create new empty collections — they never modify
 * existing rows — so a dump taken at any point during startup captures the correct
 * user data regardless of whether WatermelonDB has already applied the migration.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';

import { CURRENT_DATABASE_VERSION } from '@/constants/database';
import { WEB_BACKUP_DB_VERSION_KEY, WEB_BACKUP_INDEX_KEY } from '@/constants/exportImport';
import { isStaticExport } from '@/constants/platform';
import { handleError } from '@/utils/handleError';

import { dumpDatabase } from './exportDb';
import type { BackupFileMeta } from './preMigrationBackup';
import {
  deleteWebBackupPayload,
  hasWebBackupPayload,
  readWebBackupPayload,
  writeWebBackupPayload,
} from './webBackupPayloadStore';

export type { BackupFileMeta };

const MAX_BACKUPS = 3;

async function computeHash(content: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(content);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
    .slice(0, 16);
}

export async function getWebBackupContent(hash: string): Promise<null | string> {
  return readWebBackupPayload(hash);
}

export async function getStoredBackups(): Promise<BackupFileMeta[]> {
  try {
    const raw = localStorage.getItem(WEB_BACKUP_INDEX_KEY);
    if (!raw) {
      return [];
    }

    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }

    return parsed.filter(
      (item): item is BackupFileMeta =>
        typeof item === 'object' &&
        item !== null &&
        typeof (item as BackupFileMeta).uri === 'string' &&
        typeof (item as BackupFileMeta).createdAt === 'string'
    );
  } catch {
    return [];
  }
}

function saveBackupIndex(backups: BackupFileMeta[]): void {
  localStorage.setItem(WEB_BACKUP_INDEX_KEY, JSON.stringify(backups));
}

function backupPayloadKey(uri: string): string {
  return uri.replace('web-backup://', '');
}

function isQuotaExceededError(error: unknown): boolean {
  return (
    error instanceof DOMException &&
    (error.name === 'QuotaExceededError' || error.name === 'NS_ERROR_DOM_QUOTA_REACHED')
  );
}

async function commitBackupIndex(backups: BackupFileMeta[]): Promise<void> {
  const keep = backups.slice(0, MAX_BACKUPS);
  const remove = backups.slice(MAX_BACKUPS);

  saveBackupIndex(keep);
  for (const backup of remove) {
    await deleteWebBackupPayload(backupPayloadKey(backup.uri));
  }
}

async function storeBackupContentWithRecovery(
  uri: string,
  content: string,
  existing: BackupFileMeta[]
): Promise<BackupFileMeta[]> {
  let retained = existing.filter((backup) => backup.uri !== uri);

  if (await hasWebBackupPayload(backupPayloadKey(uri))) {
    return retained;
  }

  try {
    await writeWebBackupPayload(backupPayloadKey(uri), content);
    return retained;
  } catch (error) {
    if (!isQuotaExceededError(error)) {
      throw error;
    }
  }

  const protectedUri = retained[0]?.uri;
  while (retained.length > 0) {
    let victimIndex = -1;
    for (let index = retained.length - 1; index >= 0; index--) {
      if (retained[index].uri !== protectedUri) {
        victimIndex = index;
        break;
      }
    }

    if (victimIndex === -1) {
      throw new Error('Web backup quota exceeded while preserving the latest recovery point');
    }

    const victim = retained[victimIndex];
    retained = retained.filter((_, index) => index !== victimIndex);
    saveBackupIndex(retained);
    await deleteWebBackupPayload(backupPayloadKey(victim.uri));

    try {
      await writeWebBackupPayload(backupPayloadKey(uri), content);
      return retained;
    } catch (error) {
      if (!isQuotaExceededError(error)) {
        throw error;
      }
    }
  }

  throw new Error('Web backup quota exceeded');
}

export async function deleteBackup(uri: string): Promise<void> {
  const backups = await getStoredBackups();
  const next = backups.filter((b) => b.uri !== uri);
  await deleteWebBackupPayload(backupPayloadKey(uri));
  saveBackupIndex(next);
}

export async function waitForPreMigrationBackup(): Promise<void> {}

function canCreateWebBackup(): boolean {
  return !isStaticExport && typeof window !== 'undefined' && typeof localStorage !== 'undefined';
}

async function executeLiveBackup(reason: BackupFileMeta['reason']): Promise<string> {
  const jsonString = await dumpDatabase(undefined, { keepCycleCiphertext: true });
  const hash = await computeHash(jsonString);
  const uri = `web-backup://${hash}`;
  const createdAt = new Date().toISOString();
  const existing = await getStoredBackups();
  const hadExistingPayload = await hasWebBackupPayload(backupPayloadKey(uri));
  const retained = await storeBackupContentWithRecovery(uri, jsonString, existing);
  try {
    await commitBackupIndex([
      { uri, createdAt, fromVersion: null, toVersion: null, reason },
      ...retained,
    ]);
  } catch (error) {
    if (!hadExistingPayload) {
      await deleteWebBackupPayload(backupPayloadKey(uri));
    }

    throw error;
  }

  return hash;
}

export async function createPreRestoreBackup(): Promise<void> {
  if (!canCreateWebBackup()) {
    return;
  }

  try {
    const hash = await executeLiveBackup('pre-restore');
    console.log(`[WebBackup] Created pre-restore backup (hash: ${hash})`);
  } catch (error) {
    console.error('[WebBackup] Failed to create pre-restore backup:', error);
    // eslint-disable-next-line @typescript-eslint/no-floating-promises
    handleError(error, 'preMigrationBackup.web.preRestore');
    throw error;
  }
}

export async function createPreExerciseCatalogueBackup(): Promise<string> {
  if (!canCreateWebBackup()) {
    throw new Error('Web backup storage is not available');
  }

  try {
    const hash = await executeLiveBackup('exercise-catalogue');
    console.log(`[WebBackup] Created pre-exercise-catalogue backup (hash: ${hash})`);
    return `web-backup://${hash}`;
  } catch (error) {
    console.error('[WebBackup] Failed to create pre-exercise-catalogue backup:', error);
    // eslint-disable-next-line @typescript-eslint/no-floating-promises
    handleError(error, 'preMigrationBackup.web.preExerciseCatalogue');
    throw error;
  }
}

export async function createPreCycleEncryptionBackup(): Promise<string> {
  if (!canCreateWebBackup()) {
    throw new Error('Web backup storage is not available');
  }

  try {
    const hash = await executeLiveBackup('cycle-encryption');
    console.log(`[WebBackup] Created pre-cycle-encryption backup (hash: ${hash})`);
    return `web-backup://${hash}`;
  } catch (error) {
    console.error('[WebBackup] Failed to create pre-cycle-encryption backup:', error);
    // eslint-disable-next-line @typescript-eslint/no-floating-promises
    handleError(error, 'preMigrationBackup.web.preCycleEncryption');
    throw error;
  }
}

export async function runWebPreMigrationBackupIfNeeded(): Promise<void> {
  if (isStaticExport || typeof window === 'undefined' || typeof localStorage === 'undefined') {
    return;
  }

  let storedVersion: number | null = null;
  try {
    const raw = localStorage.getItem(WEB_BACKUP_DB_VERSION_KEY);
    storedVersion = raw !== null ? Number(raw) : null;
  } catch {
    return;
  }

  if (storedVersion === null) {
    localStorage.setItem(WEB_BACKUP_DB_VERSION_KEY, String(CURRENT_DATABASE_VERSION));
    return;
  }

  if (storedVersion >= CURRENT_DATABASE_VERSION) {
    return;
  }

  const fromVersion = storedVersion;
  const toVersion = CURRENT_DATABASE_VERSION;

  try {
    // dumpDatabase() uses WatermelonDB which internally queues operations
    // until its async setup (including migration) completes, so this is safe
    // to call even if WatermelonDB hasn't fully initialised yet.
    const jsonString = await dumpDatabase(undefined, { keepCycleCiphertext: true });
    const hash = await computeHash(jsonString);
    const createdAt = new Date().toISOString();

    const existing = await getStoredBackups();
    const uri = `web-backup://${hash}`;
    const hadExistingPayload = await hasWebBackupPayload(backupPayloadKey(uri));
    const retained = await storeBackupContentWithRecovery(uri, jsonString, existing);
    try {
      await commitBackupIndex([
        {
          uri,
          createdAt,
          fromVersion,
          toVersion,
          reason: 'schema-migration',
        },
        ...retained,
      ]);
    } catch (error) {
      if (!hadExistingPayload) {
        await deleteWebBackupPayload(backupPayloadKey(uri));
      }

      throw error;
    }

    console.log(`[WebBackup] Created backup v${fromVersion}→v${toVersion} (hash: ${hash})`);
  } catch (error) {
    console.error('[WebBackup] Failed to create backup:', error);
    // eslint-disable-next-line @typescript-eslint/no-floating-promises
    handleError(error, 'preMigrationBackup.web');
  } finally {
    try {
      localStorage.setItem(WEB_BACKUP_DB_VERSION_KEY, String(CURRENT_DATABASE_VERSION));
    } catch {}
  }
}

export { AsyncStorage };

export async function exportPortableRecoveryPoint(uri: string): Promise<string> {
  return uri;
}
