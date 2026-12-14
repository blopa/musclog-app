import {
  cacheDirectory,
  deleteAsync,
  documentDirectory,
  getInfoAsync,
  readDirectoryAsync,
} from 'expo-file-system/legacy';
import { Platform } from 'react-native';

import { DATABASE_NAME } from '@/constants/database';
import { getStoredBackups } from '@/database/preMigrationBackup';
import {
  deleteAllLocalAiModels,
  getLocalModelRoot,
  localModelStore,
} from '@/services/localModels/modelStore';
import {
  clearSimulatedStorage,
  isLocalModelSimulated,
  measureSimulatedStorage,
} from '@/services/localModels/webSimulation';
import {
  type CacheEntry,
  type ClearableStorageCategoryId,
  isTemporaryEntry,
  planTemporaryCleanup,
  type StorageCategoryId,
  TEMPORARY_CACHE_DIRECTORIES,
} from '@/utils/storageUsage';

export type StorageCategorySize = { id: StorageCategoryId; bytes: number };
export type StorageReport = { categories: StorageCategorySize[]; totalBytes: number };

const USER_PHOTO_DIRECTORIES = ['foods', 'meals', 'exercises', 'food_images', 'drafts'] as const;
const EXERCISE_IMAGE_CACHE_DIRECTORY = 'exercise-images';
const SENSOR_RECORDING_DIRECTORY = 'ble-workout-data';

export const isStorageUsageSupported = (): boolean =>
  isLocalModelSimulated() ||
  (Platform.OS !== 'web' && Boolean(documentDirectory) && Boolean(cacheDirectory));

const withTrailingSlash = (uri: string): string => (uri.endsWith('/') ? uri : `${uri}/`);
const stripTrailingSlash = (uri: string): string => uri.replace(/\/+$/, '');

async function infoOf(
  uri: string
): Promise<{ exists: boolean; isDirectory: boolean; size: number; modifiedMs: number | null }> {
  try {
    const info = await getInfoAsync(uri);
    if (!info.exists) {
      return { exists: false, isDirectory: false, size: 0, modifiedMs: null };
    }

    return {
      exists: true,
      isDirectory: info.isDirectory,
      size: typeof info.size === 'number' ? info.size : 0,
      modifiedMs: typeof info.modificationTime === 'number' ? info.modificationTime * 1000 : null,
    };
  } catch {
    return { exists: false, isDirectory: false, size: 0, modifiedMs: null };
  }
}

async function sizeOf(uri: string): Promise<number> {
  const info = await infoOf(uri);
  if (!info.exists) {
    return 0;
  }

  if (!info.isDirectory) {
    return info.size;
  }

  let children: string[];
  try {
    children = await readDirectoryAsync(uri);
  } catch {
    return 0;
  }

  const base = withTrailingSlash(uri);
  const sizes = await Promise.all(children.map((child) => sizeOf(`${base}${child}`)));

  return sizes.reduce((sum, size) => sum + size, 0);
}

async function readCacheEntries(): Promise<CacheEntry[]> {
  if (!cacheDirectory) {
    return [];
  }

  let names: string[];
  try {
    names = await readDirectoryAsync(cacheDirectory);
  } catch {
    return [];
  }

  const base = withTrailingSlash(cacheDirectory);
  const entries = await Promise.all(
    names.map(async (name): Promise<CacheEntry | null> => {
      const uri = `${base}${name}`;
      const info = await infoOf(uri);
      if (!info.exists) {
        return null;
      }

      let bytes = info.size;
      if (info.isDirectory) {
        bytes = TEMPORARY_CACHE_DIRECTORIES.has(name) ? await sizeOf(uri) : 0;
      }

      return { name, uri, isDirectory: info.isDirectory, bytes, modifiedMs: info.modifiedMs };
    })
  );

  return entries.filter((entry): entry is CacheEntry => entry !== null);
}

async function protectedBackupUris(): Promise<Set<string>> {
  const backups = await getStoredBackups();
  const uris = new Set<string>();
  for (const backup of backups) {
    uris.add(backup.uri);
    if (backup.asyncStorageUri) {
      uris.add(backup.asyncStorageUri);
    }
  }

  return uris;
}

async function databaseBytes(): Promise<number> {
  if (!documentDirectory) {
    return 0;
  }

  // WatermelonDB's file sits in the document directory on iOS and the app-data root on Android;
  // `wdbDir()` knows which, but only the document directory is reachable here, so on Android the
  // sibling `files/..` path is used.
  const roots =
    Platform.OS === 'android'
      ? [stripTrailingSlash(documentDirectory).replace(/\/files$/, '')]
      : [stripTrailingSlash(documentDirectory)];
  const names = [`${DATABASE_NAME}.db`, `${DATABASE_NAME}.db-wal`, `${DATABASE_NAME}.db-shm`];
  const sizes = await Promise.all(
    roots.flatMap((root) => names.map((name) => sizeOf(`${root}/${name}`)))
  );

  return sizes.reduce((sum, size) => sum + size, 0);
}

function reportOf(categories: StorageCategorySize[]): StorageReport {
  return {
    categories,
    totalBytes: categories.reduce((sum, category) => sum + category.bytes, 0),
  };
}

export async function measureStorage(): Promise<StorageReport | null> {
  if (isLocalModelSimulated()) {
    return reportOf(await measureSimulatedStorage(localModelStore));
  }

  if (!isStorageUsageSupported() || !documentDirectory) {
    return null;
  }

  const documents = withTrailingSlash(documentDirectory);
  const localModelRoot = getLocalModelRoot();
  const [database, photoSizes, sensor, exerciseImages, localAiModels, cacheEntries, protectedUris] =
    await Promise.all([
      databaseBytes(),
      Promise.all(USER_PHOTO_DIRECTORIES.map((name) => sizeOf(`${documents}${name}`))),
      sizeOf(`${documents}${SENSOR_RECORDING_DIRECTORY}`),
      sizeOf(`${documents}${EXERCISE_IMAGE_CACHE_DIRECTORY}`),
      localModelRoot ? sizeOf(localModelRoot) : Promise.resolve(0),
      readCacheEntries(),
      protectedBackupUris(),
    ]);

  const recoveryPoints = (await Promise.all([...protectedUris].map(sizeOf))).reduce(
    (sum, size) => sum + size,
    0
  );
  const temporary = cacheEntries
    .filter((entry) => isTemporaryEntry(entry, protectedUris))
    .reduce((sum, entry) => sum + entry.bytes, 0);

  const categories: StorageCategorySize[] = [
    { id: 'database', bytes: database },
    { id: 'photos', bytes: photoSizes.reduce((sum, size) => sum + size, 0) },
    { id: 'sensorRecordings', bytes: sensor },
    { id: 'recoveryPoints', bytes: recoveryPoints },
    { id: 'exerciseImages', bytes: exerciseImages },
    { id: 'localAiModels', bytes: localAiModels },
    { id: 'temporary', bytes: temporary },
  ];

  return reportOf(categories);
}

async function deleteAll(uris: string[]): Promise<void> {
  await Promise.all(uris.map((uri) => deleteAsync(uri, { idempotent: true })));
}

async function clearExerciseImages(): Promise<number> {
  if (!documentDirectory) {
    return 0;
  }

  const uri = `${withTrailingSlash(documentDirectory)}${EXERCISE_IMAGE_CACHE_DIRECTORY}`;
  const before = await sizeOf(uri);
  await deleteAll([uri]);

  return before;
}

async function clearLocalAiModels(): Promise<number> {
  const root = getLocalModelRoot();
  const before = root ? await sizeOf(root) : 0;
  await deleteAllLocalAiModels();

  return before;
}

async function clearTemporaryFiles(): Promise<number> {
  const [entries, protectedUris] = await Promise.all([readCacheEntries(), protectedBackupUris()]);
  const { remove } = planTemporaryCleanup(entries, protectedUris, Date.now());
  await deleteAll(remove.map((entry) => entry.uri));

  return remove.reduce((sum, entry) => sum + entry.bytes, 0);
}

export async function clearStorageCategory(id: ClearableStorageCategoryId): Promise<number> {
  if (!isStorageUsageSupported()) {
    throw new Error('Storage cleanup is not available on this platform');
  }

  if (isLocalModelSimulated()) {
    return clearSimulatedStorage(localModelStore, id);
  }

  // eslint-disable-next-line @typescript-eslint/switch-exhaustiveness-check
  switch (id) {
    case 'exerciseImages':
      return clearExerciseImages();
    case 'localAiModels':
      return clearLocalAiModels();
    default:
      return clearTemporaryFiles();
  }
}
