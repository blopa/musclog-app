import { DEFAULT_LOCAL_MODEL } from '@/constants/localModels';
import { totalDownloadBytes } from '@/utils/localModels/install';

import * as native from '../webSimulation';
import {
  clearSimulatedStorage,
  createSimulatedModelStore,
  LOCAL_MODEL_SIMULATION_STORAGE_KEY,
  measureSimulatedStorage,
  readLocalModelSimulation,
  SIMULATED_DOWNLOAD_MS,
  SIMULATED_VERIFY_MS,
} from '../webSimulation.web';

const values = new Map<string, string>();

beforeEach(() => {
  jest.useFakeTimers();
  values.clear();
  Object.assign(globalThis, {
    window: {
      localStorage: {
        getItem: (key: string) => values.get(key) ?? null,
        setItem: (key: string, value: string) => values.set(key, value),
      },
    },
  });
});

afterEach(() => {
  jest.useRealTimers();
  delete (globalThis as { window?: unknown }).window;
});

function emptyStore() {
  values.set(LOCAL_MODEL_SIMULATION_STORAGE_KEY, 'empty');

  return createSimulatedModelStore(DEFAULT_LOCAL_MODEL)!;
}

describe('local model web simulation', () => {
  it('is off without the storage key', () => {
    expect(readLocalModelSimulation()).toBeNull();
    expect(createSimulatedModelStore(DEFAULT_LOCAL_MODEL)).toBeNull();

    values.set(LOCAL_MODEL_SIMULATION_STORAGE_KEY, 'empty');
    expect(readLocalModelSimulation()).toBe('empty');
  });

  it('does nothing in a phone build, even with the storage key', () => {
    values.set(LOCAL_MODEL_SIMULATION_STORAGE_KEY, 'installed');

    expect(native.isLocalModelSimulated()).toBe(false);
    expect(native.createSimulatedModelStore(DEFAULT_LOCAL_MODEL)).toBeNull();
  });

  it('lists the installed model under storage and frees it on clear', async () => {
    values.set(LOCAL_MODEL_SIMULATION_STORAGE_KEY, 'installed');
    const store = createSimulatedModelStore(DEFAULT_LOCAL_MODEL)!;
    const bytes = totalDownloadBytes(DEFAULT_LOCAL_MODEL, { withProjector: true });

    expect(await measureSimulatedStorage(store)).toContainEqual({ id: 'localAiModels', bytes });
    expect(await clearSimulatedStorage(store, 'temporary')).toBe(0);
    expect(await clearSimulatedStorage(store, 'localAiModels')).toBe(bytes);
    expect(store.getSnapshot().state.kind).toBe('notInstalled');
  });

  it('downloads, verifies and stays installed for the next page load', async () => {
    const store = emptyStore();

    await store.start({ withProjector: true });
    jest.advanceTimersByTime(SIMULATED_DOWNLOAD_MS / 2);
    const halfway = store.getSnapshot().state;
    expect(halfway.kind).toBe('downloading');
    expect(halfway).toMatchObject({
      totalBytes: totalDownloadBytes(DEFAULT_LOCAL_MODEL, { withProjector: true }),
    });

    jest.advanceTimersByTime(SIMULATED_DOWNLOAD_MS + SIMULATED_VERIFY_MS);

    expect(store.getSnapshot().state.kind).toBe('ready');
    expect(createSimulatedModelStore(DEFAULT_LOCAL_MODEL)!.getSnapshot().state.kind).toBe('ready');
  });

  it('pauses, resumes and deletes', async () => {
    const store = emptyStore();

    await store.start();
    jest.advanceTimersByTime(1000);
    await store.pause();
    const paused = store.getSnapshot().state;
    jest.advanceTimersByTime(SIMULATED_DOWNLOAD_MS);
    expect(store.getSnapshot().state).toEqual(paused);

    await store.resume();
    jest.advanceTimersByTime(SIMULATED_DOWNLOAD_MS + SIMULATED_VERIFY_MS);
    await store.remove();

    expect(store.getSnapshot().state.kind).toBe('notInstalled');
    expect(values.get(LOCAL_MODEL_SIMULATION_STORAGE_KEY)).toBe('empty');
  });
});
