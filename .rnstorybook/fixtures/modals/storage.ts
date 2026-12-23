import type { StorageReport } from '@/services/storageUsage';
import type { ClearableStorageCategoryId } from '@/utils/storageUsage';
export const isStorageUsageSupported = () => true;
const categories: StorageReport['categories'] = [
  { id: 'database', bytes: 24000000 },
  { id: 'photos', bytes: 13000000 },
  { id: 'sensorRecordings', bytes: 3600000 },
  { id: 'recoveryPoints', bytes: 4000000 },
  { id: 'exerciseImages', bytes: 8000000 },
  { id: 'localAiModels', bytes: 0 },
  { id: 'temporary', bytes: 1200000 },
];
export async function measureStorage(): Promise<StorageReport> {
  return {
    categories: categories.map((item) => ({ ...item })),
    totalBytes: categories.reduce((total, item) => total + item.bytes, 0),
  };
}

export async function clearStorageCategory(id: ClearableStorageCategoryId) {
  const item = categories.find((category) => category.id === id);
  const bytes = item?.bytes ?? 0;
  if (item) {
    item.bytes = 0;
  }

  return bytes;
}
