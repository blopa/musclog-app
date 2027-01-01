import { formatAppRoundedDecimal } from 'platework/src/utils/formatAppNumber';

export const STORAGE_CATEGORY_IDS = [
  'database',
  'photos',
  'sensorRecordings',
  'recoveryPoints',
  'exerciseImages',
  'localAiModels',
  'temporary',
] as const;
export type StorageCategoryId = (typeof STORAGE_CATEGORY_IDS)[number];

export const CLEARABLE_STORAGE_CATEGORY_IDS = [
  'exerciseImages',
  'localAiModels',
  'temporary',
] as const;
export type ClearableStorageCategoryId = (typeof CLEARABLE_STORAGE_CATEGORY_IDS)[number];

export function isClearableStorageCategory(
  id: StorageCategoryId
): id is ClearableStorageCategoryId {
  return (CLEARABLE_STORAGE_CATEGORY_IDS as readonly StorageCategoryId[]).includes(id);
}

export const TEMPORARY_MIN_AGE_MS = 60 * 60 * 1000;

export const TEMPORARY_CACHE_DIRECTORIES: ReadonlySet<string> = new Set([
  'ble-workout-share',
  'ImageManipulator',
  'ImagePicker',
]);

export type CacheEntry = {
  name: string;
  uri: string;
  isDirectory: boolean;
  bytes: number;
  modifiedMs: number | null;
};

export type TemporaryCleanupPlan = {
  remove: CacheEntry[];
  tooNew: CacheEntry[];
};

export function planTemporaryCleanup(
  entries: readonly CacheEntry[],
  protectedUris: ReadonlySet<string>,
  now: number
): TemporaryCleanupPlan {
  const remove: CacheEntry[] = [];
  const tooNew: CacheEntry[] = [];

  for (const entry of entries) {
    if (!isTemporaryEntry(entry, protectedUris)) {
      continue;
    }

    if (entry.modifiedMs === null || now - entry.modifiedMs < TEMPORARY_MIN_AGE_MS) {
      tooNew.push(entry);
      continue;
    }

    remove.push(entry);
  }

  return { remove, tooNew };
}

export function isTemporaryEntry(entry: CacheEntry, protectedUris: ReadonlySet<string>): boolean {
  if (protectedUris.has(entry.uri)) {
    return false;
  }

  return entry.isDirectory ? TEMPORARY_CACHE_DIRECTORIES.has(entry.name) : true;
}

export type StorageUnitKey = 'b' | 'kb' | 'mb' | 'gb';

const STORAGE_UNIT_STEPS: readonly StorageUnitKey[] = ['b', 'kb', 'mb', 'gb'];

export function splitStorageSize(bytes: number): { value: number; unit: StorageUnitKey } {
  let value = Math.max(0, Number.isFinite(bytes) ? bytes : 0);
  let step = 0;
  while (value >= 1000 && step < STORAGE_UNIT_STEPS.length - 1) {
    value /= 1000;
    step += 1;
  }

  return { value, unit: STORAGE_UNIT_STEPS[step] };
}

export function formatStorageSize(
  locale: string,
  bytes: number,
  unitLabels: Record<StorageUnitKey, string>
): string {
  const { value, unit } = splitStorageSize(bytes);
  const digits = unit === 'b' || unit === 'kb' || value >= 100 ? 0 : 1;

  return `${formatAppRoundedDecimal(locale, value, digits)}\u00a0${unitLabels[unit]}`;
}
