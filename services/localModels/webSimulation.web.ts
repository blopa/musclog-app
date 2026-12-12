import type { LocalModelManifest } from '@/constants/localModels';
import { createListeners } from '@/utils/createListeners';
import {
  DEFAULT_LOCAL_MODEL_SELECTION,
  type LocalModelSelection,
  NOT_INSTALLED,
  totalDownloadBytes,
} from '@/utils/localModels/install';
import type { ClearableStorageCategoryId, StorageCategoryId } from '@/utils/storageUsage';

import type { LocalModelSnapshot, LocalModelStore } from './modelStore';

export const LOCAL_MODEL_SIMULATION_STORAGE_KEY = 'musclog_local_model_simulation';
export const SIMULATED_DOWNLOAD_MS = 6000;
export const SIMULATED_VERIFY_MS = 800;
const TICK_MS = 100;

export type LocalModelSimulation = 'empty' | 'installed' | 'installedText';

const isSimulation = (value: string | null): value is LocalModelSimulation =>
  value === 'empty' || value === 'installed' || value === 'installedText';

export function readLocalModelSimulation(): LocalModelSimulation | null {
  const allowed = __DEV__ || process.env.EXPO_PUBLIC_SCREENSHOT_MODE === '1';
  if (!allowed || typeof window === 'undefined') {
    return null;
  }

  try {
    const value = window.localStorage.getItem(LOCAL_MODEL_SIMULATION_STORAGE_KEY);

    return isSimulation(value) ? value : null;
  } catch {
    return null;
  }
}

export const isLocalModelSimulated = (): boolean => readLocalModelSimulation() !== null;

function remember(value: LocalModelSimulation) {
  try {
    window.localStorage.setItem(LOCAL_MODEL_SIMULATION_STORAGE_KEY, value);
  } catch {
    return;
  }
}

const readySnapshot = (selection: LocalModelSelection): LocalModelSnapshot => ({
  supported: true,
  state: { kind: 'ready', revision: 'web-simulation', withProjector: selection.withProjector },
  selection,
  updateAvailable: false,
  projectorInstalled: selection.withProjector,
});

const emptySnapshot = (selection: LocalModelSelection): LocalModelSnapshot => ({
  supported: true,
  state: NOT_INSTALLED,
  selection,
  updateAvailable: false,
  projectorInstalled: false,
});

export function createSimulatedModelStore(
  manifest: LocalModelManifest,
  { persists = true }: { persists?: boolean } = {}
): LocalModelStore | null {
  const stored = readLocalModelSimulation();
  if (!stored) {
    return null;
  }

  const { subscribe, notify } = createListeners();
  let snapshot =
    stored === 'installed' || stored === 'installedText'
      ? readySnapshot({ withProjector: stored === 'installed' })
      : emptySnapshot(DEFAULT_LOCAL_MODEL_SELECTION);
  let timer: ReturnType<typeof setTimeout> | null = null;

  const publish = (next: LocalModelSnapshot) => {
    snapshot = next;
    notify();
  };

  const stop = () => {
    if (timer === null) {
      return;
    }

    clearTimeout(timer);
    timer = null;
  };

  const transfer = (selection: LocalModelSelection, receivedBytes: number) => {
    const totalBytes = totalDownloadBytes(manifest, selection);
    publish({
      ...emptySnapshot(selection),
      state: { kind: 'downloading', receivedBytes, totalBytes },
    });
    timer = setTimeout(() => {
      const next = receivedBytes + totalBytes / (SIMULATED_DOWNLOAD_MS / TICK_MS);
      if (next < totalBytes) {
        transfer(selection, next);
        return;
      }

      publish({ ...emptySnapshot(selection), state: { kind: 'verifying' } });
      timer = setTimeout(() => {
        timer = null;
        if (persists) {
          remember(selection.withProjector ? 'installed' : 'installedText');
        }

        publish(readySnapshot(selection));
      }, SIMULATED_VERIFY_MS);
    }, TICK_MS);
  };

  const reset = async () => {
    stop();
    if (persists) {
      remember('empty');
    }

    publish(emptySnapshot(snapshot.selection));
  };

  return {
    manifest,
    getSnapshot: () => snapshot,
    subscribe,
    refresh: async () => {},
    getInstalled: async () => null,
    getSpaceCheck: async () => ({ enough: true }),
    start: async (selection = DEFAULT_LOCAL_MODEL_SELECTION) => {
      if (snapshot.state.kind === 'notInstalled') {
        transfer(selection, 0);
      }
    },
    pause: async () => {
      if (snapshot.state.kind !== 'downloading') {
        return;
      }

      stop();
      publish({ ...snapshot, state: { ...snapshot.state, kind: 'paused' } });
    },
    resume: async () => {
      if (snapshot.state.kind === 'paused') {
        transfer(snapshot.selection, snapshot.state.receivedBytes);
      }
    },
    cancel: reset,
    remove: reset,
    importFiles: async () => ({ ok: false, reason: 'unsupported' }),
  };
}

function installedBytes(store: LocalModelStore): number {
  const { state } = store.getSnapshot();

  return state.kind === 'ready'
    ? totalDownloadBytes(store.manifest, { withProjector: state.withProjector })
    : 0;
}

export async function measureSimulatedStorage(
  store: LocalModelStore
): Promise<{ id: StorageCategoryId; bytes: number }[]> {
  const estimate = await navigator.storage?.estimate?.();

  return [
    { id: 'database', bytes: estimate?.usage ?? 0 },
    { id: 'photos', bytes: 0 },
    { id: 'sensorRecordings', bytes: 0 },
    { id: 'recoveryPoints', bytes: 0 },
    { id: 'exerciseImages', bytes: 0 },
    { id: 'localAiModels', bytes: installedBytes(store) },
    { id: 'temporary', bytes: 0 },
  ];
}

export async function clearSimulatedStorage(
  store: LocalModelStore,
  id: ClearableStorageCategoryId
): Promise<number> {
  const freed = id === 'localAiModels' ? installedBytes(store) : 0;
  if (freed > 0) {
    await store.remove();
  }

  return freed;
}
