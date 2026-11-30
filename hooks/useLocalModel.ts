import { useSyncExternalStore } from 'react';

import {
  type LocalModelSnapshot,
  type LocalModelStore,
  localModelStore,
} from '@/services/localModels/modelStore';

export function useLocalModel(store: LocalModelStore = localModelStore): LocalModelSnapshot {
  return useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
}
