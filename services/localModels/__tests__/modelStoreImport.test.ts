import { DEFAULT_LOCAL_MODEL } from '@/constants/localModels';
import { reportAiEvent } from '@/utils/aiTelemetry';
import { handleError } from '@/utils/handleError';

type Entry = { dir: boolean; size: number; text?: string };

const mockFs = new Map<string, Entry>();
const mockStorage = new Map<string, string>();
let mockFree = 10e9;
let mockStatus = 200;
let mockBadHash: string | null = null;
let mockCopyFails = false;
const mockUrls: string[] = [];
const mockExcluded: string[] = [];

const ROOT = 'file:///no-backup/local-ai';
const MODEL = DEFAULT_LOCAL_MODEL.files.find((file) => file.role === 'model')!;
const PROJECTOR = DEFAULT_LOCAL_MODEL.files.find((file) => file.role === 'projector')!;
const FOLDER = `${ROOT}/models/${DEFAULT_LOCAL_MODEL.id}@${DEFAULT_LOCAL_MODEL.revision}`;
const IMPORT_DIR = `${ROOT}/.import`;

jest.mock('@/utils/aiTelemetry', () => ({ reportAiEvent: jest.fn() }));
jest.mock('expo-file-system/legacy', () => ({
  makeDirectoryAsync: jest.fn(async (uri: string) => {
    mockFs.set(uri, { dir: true, size: 0 });
  }),
  getInfoAsync: jest.fn(async (uri: string) => {
    const entry = mockFs.get(uri);

    return entry
      ? { exists: true, isDirectory: entry.dir, size: entry.size, uri }
      : { exists: false, isDirectory: false, uri };
  }),
  deleteAsync: jest.fn(async (uri: string) => {
    for (const key of [...mockFs.keys()]) {
      if (key === uri || key.startsWith(`${uri}/`)) {
        mockFs.delete(key);
      }
    }
  }),
  moveAsync: jest.fn(async ({ from, to }: { from: string; to: string }) => {
    const entry = mockFs.get(from);
    if (!entry) {
      throw new Error('missing source');
    }

    mockFs.delete(from);
    mockFs.set(to, entry);
    if (entry.dir) {
      const prefix = `${from}/`;
      for (const key of [...mockFs.keys()]) {
        if (key.startsWith(prefix)) {
          const child = mockFs.get(key)!;
          mockFs.delete(key);
          mockFs.set(`${to}/${key.slice(prefix.length)}`, child);
        }
      }
    }
  }),
  copyAsync: jest.fn(async ({ from, to }: { from: string; to: string }) => {
    if (mockCopyFails) {
      throw new Error('copy failed');
    }

    const entry = mockFs.get(from);
    if (!entry) {
      throw new Error('missing source');
    }

    mockFs.set(to, { dir: entry.dir, size: entry.size });
  }),
  readAsStringAsync: jest.fn(async (uri: string) => {
    const entry = mockFs.get(uri);
    if (!entry || entry.text === undefined) {
      throw new Error('ENOENT');
    }

    return entry.text;
  }),
  writeAsStringAsync: jest.fn(async (uri: string, text: string) => {
    mockFs.set(uri, { dir: false, size: text.length, text });
  }),
  readDirectoryAsync: jest.fn(async (uri: string) => {
    const prefix = `${uri}/`;
    const names = new Set<string>();
    for (const key of mockFs.keys()) {
      if (key.startsWith(prefix)) {
        names.add(key.slice(prefix.length).split('/')[0]);
      }
    }

    return [...names];
  }),
  getFreeDiskStorageAsync: jest.fn(async () => mockFree),
  createDownloadResumable: jest.fn((url: string, dest: string) => ({
    downloadAsync: async () => {
      mockUrls.push(url);
      if (mockStatus >= 400) {
        return { status: mockStatus, uri: dest };
      }

      const { LOCAL_MODELS } = jest.requireActual('@/constants/localModels');
      const file = LOCAL_MODELS.flatMap((m: { files: { path: string }[] }) => m.files).find(
        (f: { path: string }) => url.endsWith(f.path)
      );
      mockFs.set(dest, { dir: false, size: file?.bytes ?? 1 });

      return { status: 200, uri: dest };
    },
    pauseAsync: async () => ({ url, fileUri: dest, options: {}, resumeData: 'resume' }),
  })),
}));

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(async (key: string) => mockStorage.get(key) ?? null),
    setItem: jest.fn(async (key: string, value: string) => {
      mockStorage.set(key, value);
    }),
    removeItem: jest.fn(async (key: string) => {
      mockStorage.delete(key);
    }),
  },
}));

jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));

jest.mock('@/modules/on-device-ai', () => ({
  onDeviceAiModule: {
    storageDirectory: jest.fn(() => 'file:///no-backup/local-ai'),
    sha256File: jest.fn(async (path: string) => {
      const { LOCAL_MODELS } = jest.requireActual('@/constants/localModels');
      const file = LOCAL_MODELS.flatMap((m: { files: { path: string }[] }) => m.files).find(
        (f: { path: string }) => path.endsWith(f.path)
      );
      if (mockBadHash && path.endsWith(mockBadHash)) {
        return 'f'.repeat(64);
      }

      return file?.sha256 ?? '';
    }),
    setExcludedFromBackup: jest.fn(async (path: string) => {
      mockExcluded.push(path);

      return true;
    }),
  },
}));

import { deleteLocalModel, localModelStore, resetLocalModelStoreForTests } from '../modelStore';

const modelFile = (name = MODEL.path, size = MODEL.bytes) => ({
  uri: `content://picker/${name}`,
  name,
  size,
});
const projectorFile = () => ({
  uri: `content://picker/${PROJECTOR.path}`,
  name: PROJECTOR.path,
  size: PROJECTOR.bytes,
});

function settled(): Promise<void> {
  return new Promise((resolve) => {
    const unsubscribe = localModelStore.subscribe(check);
    function check() {
      if (['ready', 'failed', 'notInstalled'].includes(localModelStore.getSnapshot().state.kind)) {
        unsubscribe();
        resolve();
      }
    }

    check();
  });
}

async function importAndSettle(picked: Parameters<typeof localModelStore.importFiles>[0]) {
  const result = await localModelStore.importFiles(picked);
  await settled();

  return result;
}

function holdFirstCopy() {
  const fs = jest.requireMock('expo-file-system/legacy');
  let release!: () => void;
  let markStarted!: () => void;
  const started = new Promise<void>((resolve) => {
    markStarted = resolve;
  });
  fs.copyAsync.mockImplementationOnce(({ to }: { to: string }) => {
    markStarted();

    return new Promise<void>((resolve) => {
      release = () => {
        mockFs.set(to, { dir: false, size: MODEL.bytes });
        resolve();
      };
    });
  });

  return { started, release: () => release() };
}

function seedPicked(...files: { uri: string; size: number }[]) {
  for (const file of files) {
    mockFs.set(file.uri, { dir: false, size: file.size });
  }
}

beforeEach(() => {
  mockFs.clear();
  mockStorage.clear();
  mockFree = 10e9;
  mockStatus = 200;
  mockBadHash = null;
  mockCopyFails = false;
  mockUrls.length = 0;
  mockExcluded.length = 0;
  (handleError as jest.Mock).mockClear();
  (reportAiEvent as jest.Mock).mockClear();
  (jest.requireMock('expo-file-system/legacy').copyAsync as jest.Mock).mockClear();
  resetLocalModelStoreForTests();
});

describe('importing model files from storage', () => {
  it('installs a model and its projector and walks through every import phase', async () => {
    seedPicked(
      { uri: `content://picker/${MODEL.path}`, size: MODEL.bytes },
      { uri: `content://picker/${PROJECTOR.path}`, size: PROJECTOR.bytes }
    );
    const kinds: string[] = [];
    const unsubscribe = localModelStore.subscribe(() => {
      const kind = localModelStore.getSnapshot().state.kind;
      if (kinds[kinds.length - 1] !== kind) {
        kinds.push(kind);
      }
    });

    const result = await importAndSettle([modelFile(), projectorFile()]);
    unsubscribe();

    expect(result).toEqual({ ok: true });
    expect(localModelStore.getSnapshot().state).toEqual({
      kind: 'ready',
      revision: DEFAULT_LOCAL_MODEL.revision,
      withProjector: true,
    });
    expect(mockFs.has(`${FOLDER}/${MODEL.path}`)).toBe(true);
    expect(mockFs.has(`${FOLDER}/${PROJECTOR.path}`)).toBe(true);
    expect(mockFs.has(IMPORT_DIR)).toBe(false);
    expect(mockFs.has(`${ROOT}/.partial`)).toBe(false);
    expect(kinds).toEqual(['importing', 'verifying', 'installing', 'ready']);
  });

  it('installs a model file alone without a projector', async () => {
    seedPicked({ uri: `content://picker/${MODEL.path}`, size: MODEL.bytes });

    expect(await importAndSettle([modelFile()])).toEqual({ ok: true });
    expect(localModelStore.getSnapshot().state).toEqual({
      kind: 'ready',
      revision: DEFAULT_LOCAL_MODEL.revision,
      withProjector: false,
    });
    expect(mockFs.has(`${FOLDER}/${PROJECTOR.path}`)).toBe(false);
  });

  it('matches a renamed file by its exact size', async () => {
    seedPicked({ uri: 'content://picker/download (2).bin', size: MODEL.bytes });

    expect(await importAndSettle([modelFile('download (2).bin', MODEL.bytes)])).toEqual({
      ok: true,
    });
    expect(localModelStore.getSnapshot().state.kind).toBe('ready');
    expect(mockFs.has(`${FOLDER}/${MODEL.path}`)).toBe(true);
  });

  it('fails with a checksum reason, installs nothing and reports the mismatch', async () => {
    mockBadHash = MODEL.path;
    seedPicked({ uri: `content://picker/${MODEL.path}`, size: MODEL.bytes });

    expect(await importAndSettle([modelFile()])).toEqual({ ok: true });
    expect(localModelStore.getSnapshot().state).toEqual({ kind: 'failed', reason: 'checksum' });
    expect(mockFs.has(IMPORT_DIR)).toBe(false);
    expect(await localModelStore.getInstalled()).toBeNull();
    expect(reportAiEvent).toHaveBeenCalledWith(
      'local-model-checksum-mismatch',
      expect.objectContaining({ file: MODEL.path, origin: 'import' })
    );
  });

  it('refuses a name-matched file whose size differs, without copying', async () => {
    const before = localModelStore.getSnapshot().state;
    const copyAsync = jest.requireMock('expo-file-system/legacy').copyAsync as jest.Mock;

    expect(await localModelStore.importFiles([modelFile(MODEL.path, MODEL.bytes + 1)])).toEqual({
      ok: false,
      reason: 'wrongSize',
    });
    expect(copyAsync).not.toHaveBeenCalled();
    expect(localModelStore.getSnapshot().state).toEqual(before);
  });

  it.each([
    [
      'an unknown file',
      [modelFile(), { uri: 'content://picker/notes.txt', name: 'notes.txt', size: 5 }],
      'unknownFile',
    ],
    ['a duplicate', [modelFile(), modelFile()], 'duplicate'],
    ['no model file', [projectorFile()], 'noModelFile'],
  ] as const)('refuses %s without copying or changing state', async (_label, picked, reason) => {
    const before = localModelStore.getSnapshot().state;
    const copyAsync = jest.requireMock('expo-file-system/legacy').copyAsync as jest.Mock;

    expect(await localModelStore.importFiles([...picked])).toEqual({ ok: false, reason });
    expect(copyAsync).not.toHaveBeenCalled();
    expect(localModelStore.getSnapshot().state).toEqual(before);
  });

  it('refuses with noSpace without copying or changing state', async () => {
    mockFree = 1e6;
    const before = localModelStore.getSnapshot().state;
    const copyAsync = jest.requireMock('expo-file-system/legacy').copyAsync as jest.Mock;

    expect(await localModelStore.importFiles([modelFile()])).toEqual({
      ok: false,
      reason: 'noSpace',
    });
    expect(copyAsync).not.toHaveBeenCalled();
    expect(localModelStore.getSnapshot().state).toEqual(before);
  });

  it('reports a copy failure as storage, cleans up and reports once', async () => {
    mockCopyFails = true;
    seedPicked({ uri: `content://picker/${MODEL.path}`, size: MODEL.bytes });

    expect(await importAndSettle([modelFile()])).toEqual({ ok: true });
    expect(localModelStore.getSnapshot().state).toEqual({ kind: 'failed', reason: 'storage' });
    expect(mockFs.has(IMPORT_DIR)).toBe(false);
    expect(handleError).toHaveBeenCalledTimes(1);
  });

  it('returns busy while a download is running', async () => {
    const fs = jest.requireMock('expo-file-system/legacy');
    let finish!: (result: { status: number; uri: string }) => void;
    let started!: () => void;
    const ready = new Promise<void>((resolve) => {
      started = resolve;
    });
    fs.createDownloadResumable.mockImplementationOnce(() => ({
      downloadAsync: () => {
        started();
        return new Promise((resolve) => {
          finish = resolve;
        });
      },
      pauseAsync: async () => ({ url: '', fileUri: '', options: {}, resumeData: '' }),
    }));
    const download = localModelStore.start({ withProjector: false });
    await ready;

    expect(await localModelStore.importFiles([modelFile()])).toEqual({
      ok: false,
      reason: 'busy',
    });

    finish({ status: 500, uri: '' });
    await download;
  });

  it('runs outside the queue: refresh and a second import do not wait for the copy', async () => {
    seedPicked({ uri: `content://picker/${MODEL.path}`, size: MODEL.bytes });
    const fs = jest.requireMock('expo-file-system/legacy');
    const copy = holdFirstCopy();

    expect(await localModelStore.importFiles([modelFile()])).toEqual({ ok: true });
    await copy.started;
    await localModelStore.refresh();
    expect(localModelStore.getSnapshot().state.kind).toBe('importing');
    expect(await localModelStore.importFiles([modelFile()])).toEqual({
      ok: false,
      reason: 'busy',
    });

    copy.release();
    await settled();
    expect(localModelStore.getSnapshot().state.kind).toBe('ready');
  });

  it('cancel stops an import after the current file and removes the copies', async () => {
    seedPicked(
      { uri: `content://picker/${MODEL.path}`, size: MODEL.bytes },
      { uri: `content://picker/${PROJECTOR.path}`, size: PROJECTOR.bytes }
    );
    const fs = jest.requireMock('expo-file-system/legacy');
    const copy = holdFirstCopy();

    expect(await localModelStore.importFiles([modelFile(), projectorFile()])).toEqual({ ok: true });
    await copy.started;
    const cancelled = localModelStore.cancel();
    await new Promise((resolve) => setTimeout(resolve, 0));
    copy.release();
    await cancelled;

    expect(fs.copyAsync).toHaveBeenCalledTimes(1);
    expect(localModelStore.getSnapshot().state).toEqual({ kind: 'notInstalled' });
    expect(mockFs.has(IMPORT_DIR)).toBe(false);
    expect(await localModelStore.getInstalled()).toBeNull();
    expect(handleError).not.toHaveBeenCalled();
  });

  it('refresh removes a leftover import folder', async () => {
    mockFs.set(IMPORT_DIR, { dir: true, size: 0 });
    mockFs.set(`${IMPORT_DIR}/${MODEL.path}`, { dir: false, size: 1 });

    await localModelStore.refresh();

    expect(mockFs.has(IMPORT_DIR)).toBe(false);
  });

  it('remove and cancel also remove a leftover import folder', async () => {
    mockFs.set(IMPORT_DIR, { dir: true, size: 0 });
    await localModelStore.cancel();
    expect(mockFs.has(IMPORT_DIR)).toBe(false);

    mockFs.set(IMPORT_DIR, { dir: true, size: 0 });
    await deleteLocalModel();
    expect(mockFs.has(IMPORT_DIR)).toBe(false);
  });
});
