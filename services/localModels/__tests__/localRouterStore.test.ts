import { reportAiEvent } from '@/utils/aiTelemetry';

type Entry = { dir: boolean; size: number; text?: string };

const mockFs = new Map<string, Entry>();
const mockStorage = new Map<string, string>();
const mockUrls: string[] = [];
let mockFree = 10e9;

const mockRouterJson = {
  repository: '',
  revision: '',
  file: 'multilingual-e5-small-q8_0.gguf',
  bytes: 132440512,
  sha256: '64e9d486b70249537ee391c10bed279e975284006fd574bb0aadd01392cf945f',
};

const ROOT = 'file:///no-backup/local-ai';
const ROUTER_BASE = `${ROOT}/router`;
const REVISION_A = 'a'.repeat(40);
const REVISION_B = 'b'.repeat(40);

jest.mock('@/data/voiceRouterModel.json', () => mockRouterJson);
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
      mockFs.set(dest, { dir: false, size: mockRouterJson.bytes });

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
    storageDirectory: jest.fn(() => ROOT),
    sha256File: jest.fn(async (path: string) =>
      path.endsWith(mockRouterJson.file) ? mockRouterJson.sha256 : ''
    ),
    setExcludedFromBackup: jest.fn(async () => true),
  },
}));

type ModelStoreModule = typeof import('../modelStore');

function loadStore(repository: string, revision: string): ModelStoreModule {
  mockRouterJson.repository = repository;
  mockRouterJson.revision = revision;
  let loaded!: ModelStoreModule;
  jest.isolateModules(() => {
    loaded = require('../modelStore') as ModelStoreModule;
  });

  return loaded;
}

const installedFolder = (revision: string) =>
  `${ROUTER_BASE}/models/musclog-voice-router@${revision}`;

beforeEach(() => {
  mockFs.clear();
  mockStorage.clear();
  mockUrls.length = 0;
  mockFree = 10e9;
  jest.clearAllMocks();
});

describe('localRouterStore', () => {
  it('is unsupported and downloads nothing while the manifest names no published revision', async () => {
    const { localRouterStore } = loadStore('', '');

    await localRouterStore.refresh();
    expect(localRouterStore.getSnapshot().supported).toBe(false);

    await localRouterStore.start();

    expect(mockUrls).toHaveLength(0);
    expect(mockFs.size).toBe(0);
    expect(reportAiEvent).not.toHaveBeenCalled();
  });

  it('downloads a published router into its own folder and returns it from getInstalled', async () => {
    const { localRouterStore } = loadStore('someone/router', REVISION_A);

    await localRouterStore.refresh();
    expect(localRouterStore.getSnapshot().supported).toBe(true);

    await localRouterStore.start();

    expect(mockUrls).toHaveLength(1);
    expect(mockUrls[0]).toContain('someone/router');
    expect(mockFs.has(`${installedFolder(REVISION_A)}/${mockRouterJson.file}`)).toBe(true);
    expect(mockFs.has(`${installedFolder(REVISION_A)}/installed.json`)).toBe(true);
    expect(localRouterStore.getSnapshot().state.kind).toBe('ready');

    const installed = await localRouterStore.getInstalled();
    expect(installed?.manifest.id).toBe('musclog-voice-router');
    expect(installed?.modelPath).toBe(`${installedFolder(REVISION_A)}/${mockRouterJson.file}`);
    expect(installed?.projectorPath).toBeNull();
  });

  it('does not return an install of an older revision', async () => {
    const older = loadStore('someone/router', REVISION_A);
    await older.localRouterStore.start();
    expect(mockFs.has(`${installedFolder(REVISION_A)}/installed.json`)).toBe(true);

    const newer = loadStore('someone/router', REVISION_B);
    await newer.localRouterStore.refresh();

    expect(await newer.localRouterStore.getInstalled()).toBeNull();
  });

  it('deleteLocalModel leaves the router installed and its files in place', async () => {
    const { localRouterStore, deleteLocalModel, registerLocalModelUnloader } = loadStore(
      'someone/router',
      REVISION_A
    );
    registerLocalModelUnloader(async () => {});
    await localRouterStore.start();

    await deleteLocalModel();

    expect(mockFs.has(`${installedFolder(REVISION_A)}/installed.json`)).toBe(true);
    expect(mockFs.has(`${installedFolder(REVISION_A)}/${mockRouterJson.file}`)).toBe(true);
    expect(localRouterStore.getSnapshot().state.kind).toBe('ready');
  });

  it('deleteAllLocalAiModels removes the router files and unloads first', async () => {
    const { localRouterStore, deleteAllLocalAiModels, registerLocalModelUnloader } = loadStore(
      'someone/router',
      REVISION_A
    );
    const unload = jest.fn(async () => {});
    registerLocalModelUnloader(unload);
    await localRouterStore.start();
    expect(mockFs.has(`${installedFolder(REVISION_A)}/installed.json`)).toBe(true);

    await deleteAllLocalAiModels();

    expect(unload).toHaveBeenCalled();
    expect(mockFs.has(`${installedFolder(REVISION_A)}/installed.json`)).toBe(false);
    expect(mockFs.has(`${ROUTER_BASE}/models`)).toBe(false);
    expect(localRouterStore.getSnapshot().state.kind).toBe('notInstalled');
  });
});
