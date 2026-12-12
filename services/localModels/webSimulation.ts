import type { LocalModelManifest } from '@/constants/localModels';
import type { ClearableStorageCategoryId, StorageCategoryId } from '@/utils/storageUsage';

import type { LocalModelStore } from './modelStore';

export const isLocalModelSimulated = (): boolean => false;

export function createSimulatedModelStore(
  _manifest: LocalModelManifest,
  _options?: { persists?: boolean }
): LocalModelStore | null {
  return null;
}

export async function measureSimulatedStorage(
  _store: LocalModelStore
): Promise<{ id: StorageCategoryId; bytes: number }[]> {
  return [];
}

export async function clearSimulatedStorage(
  _store: LocalModelStore,
  _id: ClearableStorageCategoryId
): Promise<number> {
  return 0;
}
