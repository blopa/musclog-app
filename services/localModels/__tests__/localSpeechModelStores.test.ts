import {
  SPEECH_BASE_MODEL_DOWNLOAD_STATE,
  SPEECH_TINY_MODEL_DOWNLOAD_STATE,
} from '@/constants/misc';
import { SPEECH_MODELS } from '@/constants/speechModels';
import { reportAiEvent } from '@/utils/aiTelemetry';

type Entry = { dir: boolean; size: number; text?: string };

const mockFs = new Map<string, Entry>();
const mockStorage = new Map<string, string>();
const mockUrls: string[] = [];
const mockRelease = jest.fn(async () => {});
let mockFree = 10e9;
let mockBadHash: string | null = null;
let mockNativeModule: unknown = null;
let mockHoldNext = false;
let mockHoldResolve: ((value: null) => void) | null = null;
let mockNetworkFailures = 0;

const ROOT = 'file:///no-backup/local-ai';
const TINY_FILE = SPEECH_MODELS.tiny.files[0].path;
const TINY_FOLDER = `${ROOT}/speech-tiny`;
const BASE_FOLDER = `${ROOT}/speech-base`;

jest.mock('@/utils/aiTelemetry', () => ({ reportAiEvent: jest.fn() }));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));

jest.mock('@/services/speech/localSpeechRuntime', () => ({
  localSpeechRuntime: { release: (...args: unknown[]) => mockRelease(...(args as [])) },
}));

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
    downloadAsync: () => {
      mockUrls.push(url);
      if (mockNetworkFailures > 0) {
        mockNetworkFailures -= 1;

        return Promise.reject(new Error('Network request failed'));
      }
      if (mockHoldNext) {
        mockHoldNext = false;

        return new Promise<null>((resolve) => {
          mockHoldResolve = resolve;
        });
      }

      const file = url.split('/').pop() ?? '';
      const bytes =
        Object.values(
          require('@/constants/speechModels').SPEECH_MODELS as Record<
            string,
            { files: { path: string; bytes: number }[] }
          >
        )
          .flatMap((m) => m.files)
          .find((f) => f.path === file)?.bytes ?? 1;
      mockFs.set(dest, { dir: false, size: bytes });

      return Promise.resolve({ status: 200, uri: dest });
    },
    pauseAsync: async () => {
      mockHoldResolve?.(null);
      mockHoldResolve = null;

      return { url, fileUri: dest, options: {}, resumeData: 'resume' };
    },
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

jest.mock('@/modules/on-device-ai', () => ({
  get onDeviceAiModule() {
    return mockNativeModule;
  },
}));

import {
  localSpeechModelStores,
  resetLocalModelStoreForTests,
} from '@/services/localModels/modelStore';

const tiny = localSpeechModelStores.tiny;
const base = localSpeechModelStores.base;

function nativeModule() {
  return {
    storageDirectory: jest.fn(() => ROOT),
    sha256File: jest.fn(async (path: string) => {
      const file = Object.values(SPEECH_MODELS)
        .flatMap((m) => m.files)
        .find((f) => path.endsWith(f.path));
      if (mockBadHash && path.endsWith(mockBadHash)) {
        return 'f'.repeat(64);
      }

      return file?.sha256 ?? '';
    }),
    setExcludedFromBackup: jest.fn(async () => true),
  };
}

beforeEach(() => {
  mockFs.clear();
  mockStorage.clear();
  mockUrls.length = 0;
  mockFree = 10e9;
  mockBadHash = null;
  mockHoldNext = false;
  mockHoldResolve = null;
  mockNetworkFailures = 0;
  mockNativeModule = nativeModule();
  mockRelease.mockClear();
  jest.clearAllMocks();
  resetLocalModelStoreForTests();
});

describe('localSpeechModelStores', () => {
  it('keeps three stores with their own state keys and folders', async () => {
    await tiny.start();
    await base.start();

    expect(tiny).not.toBe(base);
    expect(mockStorage.has(SPEECH_TINY_MODEL_DOWNLOAD_STATE)).toBe(false);
    expect([...mockFs.keys()].some((key) => key.startsWith(TINY_FOLDER))).toBe(true);
    expect([...mockFs.keys()].some((key) => key.startsWith(BASE_FOLDER))).toBe(true);
    expect(
      [...mockFs.keys()]
        .filter((key) => key.startsWith(TINY_FOLDER))
        .some((key) => key.startsWith(BASE_FOLDER))
    ).toBe(false);
    expect(SPEECH_TINY_MODEL_DOWNLOAD_STATE).not.toBe(SPEECH_BASE_MODEL_DOWNLOAD_STATE);
  });

  it('downloads the single model file, verifies it and becomes ready', async () => {
    await tiny.start();

    expect(mockUrls).toHaveLength(1);
    expect(mockUrls[0]).toContain(TINY_FILE);
    expect(tiny.getSnapshot().state).toEqual({
      kind: 'ready',
      revision: SPEECH_MODELS.tiny.revision,
      withProjector: false,
    });
    expect(
      mockFs.has(`${TINY_FOLDER}/installed.json`) ||
        [...mockFs.keys()].some((k) => k.endsWith('installed.json'))
    ).toBe(true);
    expect([...mockFs.keys()].some((key) => key.includes('/.partial'))).toBe(false);
  });

  it('ends failed with reason checksum and leaves nothing installed', async () => {
    mockBadHash = TINY_FILE;
    await tiny.start();

    expect(tiny.getSnapshot().state).toEqual({ kind: 'failed', reason: 'checksum' });
    expect(await tiny.getInstalled()).toBeNull();
    expect([...mockFs.keys()].some((key) => key.endsWith('installed.json'))).toBe(false);
    expect([...mockFs.keys()].some((key) => key.includes('/.partial'))).toBe(false);
    expect(reportAiEvent).toHaveBeenCalledWith(
      'local-model-checksum-mismatch',
      expect.objectContaining({ file: TINY_FILE, origin: 'download' })
    );
  });

  it('ends failed with reason network when neither source can connect', async () => {
    mockNetworkFailures = 2;
    await tiny.start();

    expect(tiny.getSnapshot().state).toEqual({ kind: 'failed', reason: 'network' });
    expect(await tiny.getInstalled()).toBeNull();
    expect(mockUrls).toHaveLength(2);
  });

  it('installs from the mirror when Hugging Face cannot be reached', async () => {
    mockNetworkFailures = 1;
    await tiny.start();

    expect(tiny.getSnapshot().state.kind).toBe('ready');
    expect(mockUrls[0]).toContain('https://huggingface.co/ggerganov/whisper.cpp/resolve/');
    expect(mockUrls[1]).toBe(
      `https://models.musclog.app/ggerganov/whisper.cpp/${SPEECH_MODELS.tiny.revision}/ggml-tiny-q5_1.bin`
    );
  });

  it('cancel returns to notInstalled and deletes partial data', async () => {
    mockHoldNext = true;
    const starting = tiny.start();
    await Promise.resolve();
    await tiny.cancel();
    await starting;

    expect(tiny.getSnapshot().state).toEqual({ kind: 'notInstalled' });
    expect([...mockFs.keys()].some((key) => key.includes('/.partial'))).toBe(false);
    expect(await tiny.getInstalled()).toBeNull();
  });

  it('pauses a running download, saves its state and resumes to ready', async () => {
    mockHoldNext = true;
    const starting = tiny.start();
    await new Promise((resolve) => setTimeout(resolve, 0));
    await tiny.pause();
    await starting;

    expect(tiny.getSnapshot().state.kind).toBe('paused');
    expect(mockStorage.has(SPEECH_TINY_MODEL_DOWNLOAD_STATE)).toBe(true);
    expect(mockStorage.has(SPEECH_BASE_MODEL_DOWNLOAD_STATE)).toBe(false);

    await tiny.resume();

    expect(tiny.getSnapshot().state.kind).toBe('ready');
    expect(await tiny.getInstalled()).not.toBeNull();
  });

  it('reports a download saved before app start as paused', async () => {
    const partialFolder = `${TINY_FOLDER}/.partial/whisper-tiny-q5_1@${SPEECH_MODELS.tiny.revision}`;
    mockFs.set(partialFolder, { dir: true, size: 0 });
    mockFs.set(`${partialFolder}/${TINY_FILE}`, { dir: false, size: 1000 });
    mockStorage.set(
      SPEECH_TINY_MODEL_DOWNLOAD_STATE,
      JSON.stringify({
        revision: SPEECH_MODELS.tiny.revision,
        path: TINY_FILE,
        selection: { withProjector: false },
        resumeData: 'resume',
      })
    );

    await tiny.refresh();

    expect(tiny.getSnapshot().state.kind).toBe('paused');
  });

  it('reports an interrupted partial with no saved state as failed interrupted', async () => {
    const partialFolder = `${TINY_FOLDER}/.partial/whisper-tiny-q5_1@${SPEECH_MODELS.tiny.revision}`;
    mockFs.set(partialFolder, { dir: true, size: 0 });
    mockFs.set(`${partialFolder}/${TINY_FILE}`, { dir: false, size: 1000 });

    await tiny.refresh();

    expect(tiny.getSnapshot().state).toEqual({ kind: 'failed', reason: 'interrupted' });
  });

  it('remove() unloads the speech runtime before deleting the install', async () => {
    await tiny.start();
    const order: string[] = [];
    mockRelease.mockImplementationOnce(async () => {
      order.push('unload');
      expect(
        mockFs.has(`${TINY_FOLDER}/installed.json`) ||
          [...mockFs.keys()].some((k) => k.endsWith('installed.json'))
      ).toBe(true);
    });

    await tiny.remove();

    expect(order).toEqual(['unload']);
    expect(tiny.getSnapshot().state).toEqual({ kind: 'notInstalled' });
    expect(await tiny.getInstalled()).toBeNull();
    expect([...mockFs.keys()].some((key) => key.endsWith('installed.json'))).toBe(false);
  });

  it('getInstalled returns the model path only when ready', async () => {
    expect(await tiny.getInstalled()).toBeNull();

    await tiny.start();
    const installed = await tiny.getInstalled();

    expect(installed?.modelPath.endsWith(TINY_FILE)).toBe(true);
    expect(installed?.modelPath.startsWith(TINY_FOLDER)).toBe(true);
  });

  it('one store being busy does not affect another', async () => {
    mockHoldNext = true;
    const starting = tiny.start();
    await new Promise((resolve) => setTimeout(resolve, 0));

    await base.start();

    expect(base.getSnapshot().state.kind).toBe('ready');
    expect(tiny.getSnapshot().state.kind).toBe('downloading');

    await tiny.pause();
    await starting;
  });

  it('is unsupported on web, where there is no on-device module', async () => {
    mockNativeModule = null;
    resetLocalModelStoreForTests();

    expect(tiny.getSnapshot().supported).toBe(false);
    await tiny.start();

    expect(mockUrls).toHaveLength(0);
    expect(tiny.getSnapshot().state.kind).toBe('notInstalled');
  });
});
