import { readFileSync } from 'fs';
import { join } from 'path';

import type { CnfInstallRecord } from '@/utils/cnf/cnfInstall';

import type { CnfInstalledDataset, CnfStorage } from '../cnfStorageTypes';

jest.mock('@/services/cnf/cnfStorage', () => ({ cnfStorage: {} }));
jest.mock('expo-crypto', () => ({}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));

const { handleError } = jest.requireMock<{ handleError: jest.Mock }>('@/utils/handleError');
const { buildCnfDataset, serializeCnfDataset } = require('../../../scripts/lib/cnfDataset.js');
const nutrients = require('../../../data/cnfNutrients.json');
const { createCnfCatalogueStore, CNF_DOWNLOAD_TIMEOUT_MS } = require('../cnfCatalogueStore');

const fixtureDir = join(__dirname, '../../../scripts/__tests__/fixtures/cnf');
const readFixture = (name: string) => readFileSync(join(fixtureDir, name), 'utf8');

const datasetText = serializeCnfDataset(
  buildCnfDataset(
    {
      foodName: readFixture('Food_Name.csv'),
      foodGroup: readFixture('CNF_Food_Group.csv'),
      nutrientName: readFixture('Nutrient_Name.csv'),
      nutrientAmount: readFixture('Nutrient_Amount.csv'),
      measureName: readFixture('Measure_Name.csv'),
      measureWeight: readFixture('Measure_Weight_Conversion.csv'),
    },
    { nutrients, edition: '2026' }
  ).dataset
);

const digest = async (text: string) => `sha-${text.length}`;
const PINNED_SHA = `sha-${datasetText.length}`;

function makeStorage(initial?: { record: CnfInstallRecord; text: string }) {
  let record: CnfInstallRecord | null = initial?.record ?? null;
  let text: string | null = initial?.text ?? null;
  const storage = {
    readRecord: jest.fn(async () => record),
    readInstalled: jest.fn(async (): Promise<CnfInstalledDataset | null> =>
      record && text !== null ? { record, text } : null
    ),
    writeInstalled: jest.fn(async (next: CnfInstallRecord, nextText: string) => {
      record = next;
      text = nextText;
    }),
    remove: jest.fn(async () => {
      record = null;
      text = null;
    }),
  };

  return { storage: storage as CnfStorage & typeof storage, peek: () => ({ record, text }) };
}

function makeStore(overrides: Record<string, unknown> = {}, storage = makeStorage().storage) {
  const dataset = {
    version: '2026.1',
    url: 'https://example.test/cnf.json',
    sha256: PINNED_SHA,
    bytes: 123,
    foodCount: 9,
    ...(overrides.dataset as object | undefined),
  };
  const fetchText = (overrides.fetchText as jest.Mock) ?? jest.fn(async () => datasetText);
  const store = createCnfCatalogueStore({
    storage,
    dataset,
    fetchText,
    digest: (overrides.digest as typeof digest) ?? digest,
    now: () => 1_700_000_000_000,
  });

  return { store, storage, fetchText };
}

beforeEach(() => {
  handleError.mockClear();
});

describe('cnfCatalogueStore', () => {
  test('starts unchecked and refresh reads the stored record', async () => {
    const stored = makeStorage({
      record: {
        version: '2026.1',
        file: 'cnf-2026.1.json',
        sha256: PINNED_SHA,
        bytes: 123,
        foodCount: 9,
        installedAt: 5,
      },
      text: datasetText,
    });
    const { store } = makeStore({}, stored.storage);

    expect(store.getState()).toEqual({
      checked: false,
      installed: null,
      downloading: false,
      failure: null,
    });
    await store.refresh();
    expect(store.getState().checked).toBe(true);
    expect(store.getState().installed?.version).toBe('2026.1');
  });

  test('a successful download writes the record and loads without reading storage again', async () => {
    const { store, storage, fetchText } = makeStore();
    const listener = jest.fn();
    store.subscribe(listener);

    await expect(store.download()).resolves.toBe(true);

    expect(fetchText).toHaveBeenCalledTimes(1);
    const [url, signal] = fetchText.mock.calls[0];
    expect(url).toBe('https://example.test/cnf.json');
    expect(signal).toBeInstanceOf(AbortSignal);
    expect(storage.writeInstalled).toHaveBeenCalledWith(
      expect.objectContaining({
        version: '2026.1',
        file: 'cnf-2026.1.json',
        sha256: PINNED_SHA,
        bytes: 123,
        foodCount: 9,
      }),
      datasetText
    );
    expect(store.getState()).toEqual(
      expect.objectContaining({ downloading: false, failure: null })
    );
    expect(store.getState().installed?.version).toBe('2026.1');
    expect(listener).toHaveBeenCalled();

    const readsBefore = storage.readInstalled.mock.calls.length;
    const catalogue = await store.load();
    expect(catalogue?.foods).toHaveLength(9);
    expect(storage.readInstalled.mock.calls.length).toBe(readsBefore);
  });

  test('concurrent downloads share one fetch', async () => {
    const { store, fetchText } = makeStore();

    const [first, second] = await Promise.all([store.download(), store.download()]);

    expect(first).toBe(true);
    expect(second).toBe(true);
    expect(fetchText).toHaveBeenCalledTimes(1);
  });

  test('a digest mismatch fails with integrity and writes nothing', async () => {
    const { store, storage } = makeStore({ digest: async () => 'not-the-pinned-digest' });

    await expect(store.download()).resolves.toBe(false);

    expect(store.getState().failure).toBe('integrity');
    expect(storage.writeInstalled).not.toHaveBeenCalled();
  });

  test('a food count that differs from the pinned count fails with integrity', async () => {
    const { store, storage } = makeStore({ dataset: { foodCount: 10 } });

    await expect(store.download()).resolves.toBe(false);

    expect(store.getState().failure).toBe('integrity');
    expect(storage.writeInstalled).not.toHaveBeenCalled();
  });

  test('a malformed file with the pinned digest fails with format', async () => {
    const bad = '{"format":99}';
    const { store, storage } = makeStore({
      dataset: { sha256: `sha-${bad.length}` },
      fetchText: jest.fn(async () => bad),
    });

    await expect(store.download()).resolves.toBe(false);

    expect(store.getState().failure).toBe('format');
    expect(storage.writeInstalled).not.toHaveBeenCalled();
  });

  test('a rejected fetch fails with network and is not reported', async () => {
    const { store } = makeStore({
      fetchText: jest.fn(async () => {
        throw new Error('offline');
      }),
    });

    await expect(store.download()).resolves.toBe(false);

    expect(store.getState().failure).toBe('network');
    expect(handleError).not.toHaveBeenCalled();
  });

  test('a failed storage write fails with storage', async () => {
    const storage = makeStorage().storage;
    storage.writeInstalled.mockRejectedValueOnce(new Error('disk full'));
    const { store } = makeStore({}, storage);

    await expect(store.download()).resolves.toBe(false);

    expect(store.getState().failure).toBe('storage');
    expect(store.getState().installed).toBeNull();
  });

  test('an interrupted update keeps the previously installed version working', async () => {
    const stored = makeStorage();
    const first = makeStore({}, stored.storage);
    await expect(first.store.download()).resolves.toBe(true);

    const newer = makeStore(
      {
        dataset: { version: '2026.2', url: 'https://example.test/cnf-2.json' },
        fetchText: jest.fn(async () => {
          throw new Error('connection reset');
        }),
      },
      stored.storage
    );
    await newer.store.refresh();
    await expect(newer.store.download()).resolves.toBe(false);

    expect(newer.store.getState().installed?.version).toBe('2026.1');
    expect(newer.store.getState().failure).toBe('network');
    const catalogue = await newer.store.load();
    expect(catalogue?.foods).toHaveLength(9);
  });

  test('load returns null when nothing is installed', async () => {
    const { store } = makeStore();

    await expect(store.load()).resolves.toBeNull();
  });

  test('load drops a corrupt stored file and reports format', async () => {
    const stored = makeStorage({
      record: {
        version: '2026.1',
        file: 'cnf-2026.1.json',
        sha256: PINNED_SHA,
        bytes: 123,
        foodCount: 9,
        installedAt: 5,
      },
      text: 'corrupt',
    });
    const { store } = makeStore({}, stored.storage);

    await expect(store.load()).resolves.toBeNull();

    expect(stored.peek()).toEqual({ record: null, text: null });
    expect(store.getState()).toEqual(
      expect.objectContaining({ installed: null, failure: 'format' })
    );
  });

  test('cancel during a download resolves false without a failure', async () => {
    const fetchText = jest.fn(
      (_url: string, signal: AbortSignal) =>
        new Promise<string>((_resolve, reject) => {
          signal.addEventListener('abort', () => reject(new Error('aborted')));
        })
    );
    const { store } = makeStore({ fetchText });

    const pending = store.download();
    store.cancel();

    await expect(pending).resolves.toBe(false);
    expect(store.getState()).toEqual(
      expect.objectContaining({ downloading: false, failure: null })
    );
  });

  test('remove clears the stored install and load returns null afterwards', async () => {
    const { store, storage } = makeStore();
    await store.download();

    await store.remove();

    expect(storage.remove).toHaveBeenCalled();
    expect(store.getState().installed).toBeNull();
    await expect(store.load()).resolves.toBeNull();
  });

  test('release drops the in-memory catalogue so load reads storage again', async () => {
    const { store, storage } = makeStore();
    await store.download();
    store.release();

    const readsBefore = storage.readInstalled.mock.calls.length;
    const catalogue = await store.load();

    expect(storage.readInstalled.mock.calls.length).toBe(readsBefore + 1);
    expect(catalogue?.foods).toHaveLength(9);
  });

  test('the catalogue stays in memory while a lease is held and is dropped after the last one', async () => {
    const { store, storage } = makeStore();
    await store.download();
    const first = store.retain();
    const second = store.retain();

    first();
    first();
    const readsWhileHeld = storage.readInstalled.mock.calls.length;
    await store.load();
    expect(storage.readInstalled.mock.calls.length).toBe(readsWhileHeld);

    second();
    await store.load();
    expect(storage.readInstalled.mock.calls.length).toBe(readsWhileHeld + 1);
  });

  test('a download that never answers is aborted after the timeout with network', async () => {
    jest.useFakeTimers();
    try {
      const fetchText = jest.fn(
        (_url: string, signal: AbortSignal) =>
          new Promise<string>((_resolve, reject) => {
            signal.addEventListener('abort', () => reject(new Error('aborted')));
          })
      );
      const { store } = makeStore({ fetchText });

      const pending = store.download();
      await jest.advanceTimersByTimeAsync(CNF_DOWNLOAD_TIMEOUT_MS);

      await expect(pending).resolves.toBe(false);
      expect(store.getState()).toEqual(
        expect.objectContaining({ downloading: false, failure: 'network' })
      );
    } finally {
      jest.useRealTimers();
    }
  });
});
