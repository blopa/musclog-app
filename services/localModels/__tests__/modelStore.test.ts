import { Platform } from 'react-native';

import { LOCAL_MODEL_DOWNLOAD_STATE } from '@/constants/misc';
import { reportAiEvent } from '@/utils/aiTelemetry';
import { DEFAULT_LOCAL_MODEL } from '@/constants/localModels';

type Entry = { dir: boolean; size: number; text?: string };

const mockFs = new Map<string, Entry>();
const mockStorage = new Map<string, string>();
let mockFree = 10e9;
let mockStatus = 200;
let mockBadHash: string | null = null;
const mockUrls: string[] = [];
const mockFailedUrls: string[] = [];
const mockExcluded: string[] = [];

const ROOT = 'file:///no-backup/local-ai';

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
      if (mockStatus >= 400) {
        return { status: mockStatus, uri: dest };
      }

      const { LOCAL_MODELS, TEXT_READER_MODELS } = jest.requireActual('@/constants/localModels');
      const file = [...LOCAL_MODELS, ...Object.values(TEXT_READER_MODELS)]
        .flatMap((m) => (m as { files: { path: string; bytes: number }[] }).files)
        .find((f) => url.endsWith(f.path));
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
      const { LOCAL_MODELS, TEXT_READER_MODELS } = jest.requireActual('@/constants/localModels');
      const file = [...LOCAL_MODELS, ...Object.values(TEXT_READER_MODELS)]
        .flatMap((m) => (m as { files: { path: string; sha256: string }[] }).files)
        .find((f) => path.endsWith(f.path));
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

import { handleError } from '@/utils/handleError';
import { installedTextReader } from '@/services/localModels/installedTextReader';
import {
  deleteAllLocalAiModels,
  deleteLocalModel,
  getFreeDiskBytes,
  localModelStore,
  localTextReaderStores,
  registerLocalModelUnloader,
  resetLocalModelStoreForTests,
} from '../modelStore';

const FOLDER = `${ROOT}/models/${DEFAULT_LOCAL_MODEL.id}@${DEFAULT_LOCAL_MODEL.revision}`;

beforeEach(() => {
  mockFs.clear();
  mockStorage.clear();
  mockFree = 10e9;
  mockStatus = 200;
  mockBadHash = null;
  mockUrls.length = 0;
  mockFailedUrls.length = 0;
  mockExcluded.length = 0;
  resetLocalModelStoreForTests();
});

describe('starting a download', () => {
  it('does not reject if the storage directory lookup fails', async () => {
    const native = jest.requireMock('@/modules/on-device-ai').onDeviceAiModule;
    native.storageDirectory.mockImplementationOnce(() => {
      throw new Error('storage');
    });
    await expect(localModelStore.start()).resolves.toBeUndefined();
    expect(localModelStore.getSnapshot().state).toEqual({ kind: 'failed', reason: 'storage' });
  });

  it('treats unreadable partial files as unavailable for reuse', async () => {
    const fs = jest.requireMock('expo-file-system/legacy');
    fs.getInfoAsync.mockRejectedValueOnce(new Error('storage'));
    mockFree = 100e6;
    await expect(localModelStore.getSpaceCheck({ withProjector: false })).resolves.toMatchObject({
      enough: false,
    });
  });

  it('continues a download when native pause fails', async () => {
    const fs = jest.requireMock('expo-file-system/legacy');
    let finish!: (result: { status: number; uri: string }) => void;
    let started!: () => void;
    const ready = new Promise<void>((resolve) => {
      started = resolve;
    });
    fs.createDownloadResumable.mockImplementationOnce((_url: string, dest: string) => ({
      downloadAsync: () => {
        started();
        return new Promise((resolve) => {
          finish = resolve;
        });
      },
      pauseAsync: async () => {
        throw new Error('pause failed');
      },
    }));
    const download = localModelStore.start({ withProjector: false });
    await ready;
    const pause = localModelStore.pause();
    await Promise.resolve();
    const file = DEFAULT_LOCAL_MODEL.files.find((item) => item.role === 'model')!;
    const dest = `${ROOT}/.partial/${DEFAULT_LOCAL_MODEL.id}@${DEFAULT_LOCAL_MODEL.revision}/${file.path}`;
    mockFs.set(dest, { dir: false, size: file.bytes });
    finish({ status: 200, uri: dest });
    await Promise.all([pause, download]);
    expect(localModelStore.getSnapshot().state.kind).toBe('ready');
  });

  it('reserves the download before checking disk space', async () => {
    await Promise.all([
      localModelStore.start({ withProjector: false }),
      localModelStore.start({ withProjector: false }),
    ]);
    expect(mockUrls).toHaveLength(1);
    expect(localModelStore.getSnapshot().state.kind).toBe('ready');
  });

  it('waits for a cancelled admission check before allowing another start', async () => {
    const fs = jest.requireMock('expo-file-system/legacy');
    let release!: (bytes: number) => void;
    fs.getFreeDiskStorageAsync.mockImplementationOnce(
      () =>
        new Promise<number>((resolve) => {
          release = resolve;
        })
    );
    const first = localModelStore.start({ withProjector: false });
    const cancelling = localModelStore.cancel();
    await localModelStore.start({ withProjector: false });
    release(10e9);
    await Promise.all([first, cancelling]);
    expect(mockUrls).toHaveLength(0);
    expect(localModelStore.getSnapshot().state.kind).toBe('notInstalled');
  });

  it('reuses a complete partial file when checking free space', async () => {
    const model = DEFAULT_LOCAL_MODEL.files.find((file) => file.role === 'model')!;
    mockFs.set(
      `${ROOT}/.partial/${DEFAULT_LOCAL_MODEL.id}@${DEFAULT_LOCAL_MODEL.revision}/${model.path}`,
      {
        dir: false,
        size: model.bytes,
      }
    );
    mockFree = 350e6;
    await localModelStore.start({ withProjector: false });
    expect(localModelStore.getSnapshot().state.kind).toBe('ready');
    expect(mockUrls).toHaveLength(0);
  });

  it('downloads both files, verifies them and installs atomically', async () => {
    await localModelStore.start({ withProjector: true });

    expect(localModelStore.getSnapshot().state).toEqual({
      kind: 'ready',
      revision: DEFAULT_LOCAL_MODEL.revision,
      withProjector: true,
    });
    expect(mockUrls).toHaveLength(2);
    expect(mockUrls.every((url) => url.includes(DEFAULT_LOCAL_MODEL.revision))).toBe(true);
    expect(mockFs.has(`${FOLDER}/installed.json`)).toBe(true);
    expect([...mockFs.keys()].some((key) => key.includes('/.partial'))).toBe(false);
    expect(mockExcluded).toContain(ROOT);

    const installed = await localModelStore.getInstalled();
    expect(installed?.modelPath).toBe(`${FOLDER}/LFM2.5-VL-450M-Q4_0.gguf`);
    expect(installed?.projectorPath).toBe(`${FOLDER}/mmproj-LFM2.5-VL-450m-Q8_0.gguf`);
  });

  it('a text-only selection never fetches the projector', async () => {
    await localModelStore.start({ withProjector: false });

    expect(mockUrls).toHaveLength(1);
    expect(mockUrls[0]).toContain('Q4_0.gguf');
    const installed = await localModelStore.getInstalled();
    expect(installed?.projectorPath).toBeNull();
    expect(localModelStore.getSnapshot().projectorInstalled).toBe(false);
  });

  it('fails closed on a checksum mismatch and keeps nothing', async () => {
    mockBadHash = 'LFM2.5-VL-450M-Q4_0.gguf';
    await localModelStore.start({ withProjector: true });

    expect(localModelStore.getSnapshot().state).toEqual({ kind: 'failed', reason: 'checksum' });
    expect(await localModelStore.getInstalled()).toBeNull();
    expect([...mockFs.keys()].some((key) => key.includes('installed.json'))).toBe(false);
    expect([...mockFs.keys()].some((key) => key.includes('/.partial'))).toBe(false);
    expect(reportAiEvent).toHaveBeenCalledWith(
      'local-model-checksum-mismatch',
      expect.objectContaining({
        file: 'LFM2.5-VL-450M-Q4_0.gguf',
        origin: 'download',
        source: 'huggingface',
        resumed: false,
      })
    );
  });

  it('refuses before downloading when there is no room', async () => {
    mockFree = 100e6;
    await localModelStore.start({ withProjector: true });

    expect(localModelStore.getSnapshot().state).toEqual({ kind: 'failed', reason: 'noSpace' });
    expect(mockUrls).toHaveLength(0);
  });

  it('reports an HTTP failure and installs nothing', async () => {
    mockStatus = 404;
    await localModelStore.start({ withProjector: true });

    expect(localModelStore.getSnapshot().state).toEqual({ kind: 'failed', reason: 'http' });
    expect(await localModelStore.getInstalled()).toBeNull();
  });

  it('excludes root from backup as soon as .partial is created, even if download fails', async () => {
    mockStatus = 404;
    await localModelStore.start({ withProjector: false });

    expect(mockExcluded).toContain(ROOT);
    expect(localModelStore.getSnapshot().state).toEqual({ kind: 'failed', reason: 'http' });
  });

  it('counts unresumable partial bytes as reclaimable in the space check', async () => {
    const partialPath = `${ROOT}/.partial/${DEFAULT_LOCAL_MODEL.id}@${DEFAULT_LOCAL_MODEL.revision}/LFM2.5-VL-450M-Q4_0.gguf`;
    mockFs.set(partialPath, { dir: false, size: 150e6 });
    mockFree = 400e6;
    await expect(localModelStore.getSpaceCheck({ withProjector: false })).resolves.toEqual({
      enough: true,
    });
  });

  it('cleans up staging without leaving a partial target if moveAsync fails during install', async () => {
    const fs = jest.requireMock('expo-file-system/legacy');
    const origMove = fs.moveAsync.getMockImplementation();
    let calls = 0;
    fs.moveAsync.mockImplementation(async (args: { from: string; to: string }) => {
      calls += 1;
      if (calls === 2) {
        throw new Error('ENOSPC: no space');
      }

      return origMove(args);
    });

    await localModelStore.start({ withProjector: true });
    fs.moveAsync.mockImplementation(origMove);

    expect(localModelStore.getSnapshot().state).toEqual({ kind: 'failed', reason: 'noSpace' });
    expect([...mockFs.keys()].some((key) => key.startsWith(`${ROOT}/models/`))).toBe(false);
    expect(await localModelStore.getInstalled()).toBeNull();
  });

  it('completes cleanly when the last file finishes right as pause is called', async () => {
    const fs = jest.requireMock('expo-file-system/legacy');
    const file = DEFAULT_LOCAL_MODEL.files.find((item) => item.role === 'model')!;
    const dest = `${ROOT}/.partial/${DEFAULT_LOCAL_MODEL.id}@${DEFAULT_LOCAL_MODEL.revision}/${file.path}`;
    let finish!: (result: { status: number; uri: string }) => void;
    let started!: () => void;
    const ready = new Promise<void>((resolve) => {
      started = resolve;
    });

    fs.createDownloadResumable.mockImplementationOnce((_url: string, d: string) => ({
      downloadAsync: () => {
        started();
        return new Promise((resolve) => {
          finish = resolve;
        });
      },
      pauseAsync: async () => {
        throw new Error('DownloadTaskNotFoundException');
      },
    }));

    const download = localModelStore.start({ withProjector: false });
    await ready;

    mockFs.set(dest, { dir: false, size: file.bytes });
    finish({ status: 200, uri: dest });
    const pause = localModelStore.pause();
    await Promise.all([pause, download]);

    expect(localModelStore.getSnapshot().state.kind).toBe('ready');
    expect(mockStorage.size).toBe(0);
  });

  it('pauses cleanly between files when file 1 completes right as pause is requested', async () => {
    const fs = jest.requireMock('expo-file-system/legacy');
    const model = DEFAULT_LOCAL_MODEL.files.find((item) => item.role === 'model')!;
    const dest = `${ROOT}/.partial/${DEFAULT_LOCAL_MODEL.id}@${DEFAULT_LOCAL_MODEL.revision}/${model.path}`;
    let finish!: (result: { status: number; uri: string }) => void;
    let started!: () => void;
    const ready = new Promise<void>((resolve) => {
      started = resolve;
    });

    fs.createDownloadResumable.mockImplementationOnce((url: string, d: string) => ({
      downloadAsync: () => {
        started();
        return new Promise((resolve) => {
          finish = resolve;
        });
      },
      pauseAsync: async () => ({ url, fileUri: d, options: {}, resumeData: 'stale-file1' }),
    }));

    const download = localModelStore.start({ withProjector: true });
    await ready;

    mockFs.set(dest, { dir: false, size: model.bytes });
    finish({ status: 200, uri: dest });
    const pause = localModelStore.pause();
    await Promise.all([pause, download]);

    expect(localModelStore.getSnapshot().state).toEqual({
      kind: 'paused',
      receivedBytes: model.bytes,
      totalBytes: DEFAULT_LOCAL_MODEL.files.reduce((sum, f) => sum + f.bytes, 0),
    });
    expect(mockStorage.size).toBe(0);
  });
});

describe('the model mirror', () => {
  const model = DEFAULT_LOCAL_MODEL.files.find((item) => item.role === 'model')!;
  const HF_URL = `https://huggingface.co/${DEFAULT_LOCAL_MODEL.repo}/resolve/${DEFAULT_LOCAL_MODEL.revision}/${model.path}`;
  const MIRROR_URL = `https://models.musclog.app/${DEFAULT_LOCAL_MODEL.repo}/${DEFAULT_LOCAL_MODEL.revision}/${model.path}`;

  it('installs from the mirror when Hugging Face cannot be reached', async () => {
    failNextDownload(() => {
      throw new Error('Unable to resolve host "huggingface.co"');
    });
    await localModelStore.start({ withProjector: false });

    expect(mockFailedUrls).toEqual([HF_URL]);
    expect(mockUrls).toEqual([MIRROR_URL]);
    expect(localModelStore.getSnapshot().state.kind).toBe('ready');
  });

  it('installs from the mirror when Hugging Face answers with an error', async () => {
    failNextDownload(() => ({ status: 503, uri: '' }));
    await localModelStore.start({ withProjector: false });

    expect(mockUrls).toEqual([MIRROR_URL]);
    expect(localModelStore.getSnapshot().state.kind).toBe('ready');
  });

  function answerWithSize(size: number) {
    const { dest } = modelDestination();
    failNextDownload(() => {
      mockFs.set(dest, { dir: false, size });

      return { status: 200, uri: dest };
    });
  }

  it.each([-1, 1])(
    'installs from the mirror when Hugging Face sends a file %i byte off',
    async (offBy) => {
      answerWithSize(model.bytes + offBy);
      await localModelStore.start({ withProjector: false });

      expect(mockFailedUrls).toEqual([HF_URL]);
      expect(mockUrls).toEqual([MIRROR_URL]);
      expect(localModelStore.getSnapshot().state.kind).toBe('ready');
    }
  );

  it('keeps no file and reports both sizes when neither source sends all of it', async () => {
    jest.mocked(handleError).mockClear();
    jest.mocked(reportAiEvent).mockClear();
    answerWithSize(500);
    answerWithSize(500);
    await localModelStore.start({ withProjector: false });

    expect(localModelStore.getSnapshot().state).toEqual({ kind: 'failed', reason: 'interrupted' });
    expect(mockFs.has(modelDestination().dest)).toBe(false);
    expect(reportAiEvent).not.toHaveBeenCalled();
    expect(handleError).toHaveBeenCalledWith(
      expect.objectContaining({ message: `Downloaded 500 of ${model.bytes} bytes` }),
      'localModels.download',
      { showSnackbar: false }
    );
  });

  it('keeps a short file when the request ends because of a pause', async () => {
    const { dest } = modelDestination();
    const held = holdNextDownload(async () => ({
      url: HF_URL,
      fileUri: dest,
      options: {},
      resumeData: '500',
    }));
    const download = localModelStore.start({ withProjector: false });
    await held.ready;
    const pause = localModelStore.pause();
    mockFs.set(dest, { dir: false, size: 500 });
    held.finish({ status: 200, uri: dest });
    await Promise.all([pause, download]);

    expect(localModelStore.getSnapshot().state.kind).toBe('paused');
    expect(mockFs.get(dest)?.size).toBe(500);
    expect(mockUrls).toEqual([]);
  });

  it('tags a checksum failure of a file the mirror sent', async () => {
    failNextDownload(() => {
      throw new Error('Unable to resolve host "huggingface.co"');
    });
    mockBadHash = model.path;
    await localModelStore.start({ withProjector: false });

    expect(reportAiEvent).toHaveBeenCalledWith(
      'local-model-checksum-mismatch',
      expect.objectContaining({ source: 'mirror' })
    );
  });

  it('tags a checksum failure of a whole file that was already on disk', async () => {
    mockFs.set(modelDestination().dest, { dir: false, size: model.bytes });
    mockBadHash = model.path;
    await localModelStore.start({ withProjector: false });

    expect(mockUrls).toEqual([]);
    expect(reportAiEvent).toHaveBeenCalledWith(
      'local-model-checksum-mismatch',
      expect.objectContaining({ source: 'disk' })
    );
  });

  it('does not try the mirror after a storage failure', async () => {
    failNextDownload(() => {
      throw new Error('EACCES: permission denied');
    });
    await localModelStore.start({ withProjector: false });

    expect(mockUrls).toEqual([]);
    expect(localModelStore.getSnapshot().state).toEqual({ kind: 'failed', reason: 'storage' });
  });

  it('a download paused on the mirror resumes from the mirror', async () => {
    const fs = jest.requireMock('expo-file-system/legacy');
    const { dest } = modelDestination();
    failNextDownload(() => {
      throw new Error('Network request failed');
    });
    const held = holdNextDownload(async () => ({
      url: MIRROR_URL,
      fileUri: dest,
      options: {},
      resumeData: 'mirror-resume',
    }));
    const download = localModelStore.start({ withProjector: false });
    await held.ready;
    const pause = localModelStore.pause();
    held.finish(undefined as never);
    await Promise.all([pause, download]);

    expect(localModelStore.getSnapshot().state.kind).toBe('paused');
    expect(JSON.parse(mockStorage.get(LOCAL_MODEL_DOWNLOAD_STATE)!).url).toBe(MIRROR_URL);

    fs.createDownloadResumable.mockClear();
    await localModelStore.resume();

    expect(fs.createDownloadResumable.mock.calls[0][0]).toBe(MIRROR_URL);
    expect(fs.createDownloadResumable.mock.calls[0][4]).toBe('mirror-resume');
    expect(localModelStore.getSnapshot().state.kind).toBe('ready');
  });
});

describe('resuming on Android, where the download appends to the file on disk', () => {
  const file = DEFAULT_LOCAL_MODEL.files.find((item) => item.role === 'model')!;
  const dest = `${ROOT}/.partial/${DEFAULT_LOCAL_MODEL.id}@${DEFAULT_LOCAL_MODEL.revision}/${file.path}`;
  const resumeData: (string | undefined)[] = [];
  let os: ReturnType<typeof jest.replaceProperty>;

  beforeEach(() => {
    os = jest.replaceProperty(Platform, 'OS', 'android');
    resumeData.length = 0;
  });

  afterEach(() => os.restore());

  function savePause(offset: number) {
    mockStorage.set(
      LOCAL_MODEL_DOWNLOAD_STATE,
      JSON.stringify({
        revision: DEFAULT_LOCAL_MODEL.revision,
        path: file.path,
        selection: { withProjector: false },
        resumeData: String(offset),
      })
    );
  }

  function appendLikeAndroid() {
    const fs = jest.requireMock('expo-file-system/legacy');
    fs.createDownloadResumable.mockImplementationOnce(
      (_url: string, to: string, _options: object, _progress: unknown, offset?: string) => ({
        downloadAsync: async () => {
          resumeData.push(offset);
          const kept = offset === undefined ? 0 : (mockFs.get(to)?.size ?? 0);
          mockFs.set(to, { dir: false, size: kept + file.bytes - Number(offset ?? 0) });

          return { status: offset === undefined ? 200 : 206, uri: to };
        },
      })
    );
  }

  it('asks for what follows the bytes on disk, not the offset saved at the last pause', async () => {
    mockFs.set(dest, { dir: false, size: 3000 });
    savePause(1000);
    appendLikeAndroid();

    await localModelStore.start({ withProjector: false });

    expect(resumeData).toEqual(['3000']);
    expect(mockFs.get(`${FOLDER}/${file.path}`)?.size).toBe(file.bytes);
  });

  it('tags a checksum failure with whether the download was resumed and which build paused it', async () => {
    mockFs.set(dest, { dir: false, size: 3000 });
    mockStorage.set(
      LOCAL_MODEL_DOWNLOAD_STATE,
      JSON.stringify({
        revision: DEFAULT_LOCAL_MODEL.revision,
        path: file.path,
        selection: { withProjector: false },
        resumeData: '1000',
        appVersion: '2.20.5',
      })
    );
    appendLikeAndroid();
    mockBadHash = file.path;

    await localModelStore.start({ withProjector: false });

    expect(reportAiEvent).toHaveBeenCalledWith(
      'local-model-checksum-mismatch',
      expect.objectContaining({ origin: 'download', resumed: true, pausedBuild: '2.20.5' })
    );
  });

  it('starts over when the saved download has no file left', async () => {
    savePause(1000);
    appendLikeAndroid();

    await localModelStore.start({ withProjector: false });

    expect(resumeData).toEqual([undefined]);
    expect(mockFs.get(`${FOLDER}/${file.path}`)?.size).toBe(file.bytes);
  });

  it('starts over when the file on disk is already too long', async () => {
    mockFs.set(dest, { dir: false, size: file.bytes + 1 });
    savePause(1000);
    appendLikeAndroid();

    await localModelStore.start({ withProjector: false });

    expect(resumeData).toEqual([undefined]);
    expect(mockFs.get(`${FOLDER}/${file.path}`)?.size).toBe(file.bytes);
  });

  it('does not keep the body of an HTTP error as downloaded bytes', async () => {
    const fs = jest.requireMock('expo-file-system/legacy');
    for (let source = 0; source < 2; source += 1) {
      fs.createDownloadResumable.mockImplementationOnce((_url: string, to: string) => ({
        downloadAsync: async () => {
          mockFs.set(to, { dir: false, size: 500 });

          return { status: 503, uri: to };
        },
      }));
    }

    await localModelStore.start({ withProjector: false });

    expect(localModelStore.getSnapshot().state).toEqual({ kind: 'failed', reason: 'http' });
    expect(mockFs.has(dest)).toBe(false);
  });

  it('discards the partial and restarts cleanly when a resumed request returns HTTP 200 instead of 206', async () => {
    const fs = jest.requireMock('expo-file-system/legacy');
    mockFs.set(dest, { dir: false, size: 3000 });
    savePause(3000);
    fs.createDownloadResumable.mockImplementationOnce(
      (_url: string, to: string, _options: object, _progress: unknown, offset?: string) => ({
        downloadAsync: async () => {
          resumeData.push(offset);
          const kept = offset === undefined ? 0 : (mockFs.get(to)?.size ?? 0);
          mockFs.set(to, { dir: false, size: kept + file.bytes });

          return { status: 200, uri: to };
        },
      })
    );
    appendLikeAndroid();

    await localModelStore.start({ withProjector: false });

    expect(resumeData).toStrictEqual(['3000', undefined]);
    expect(localModelStore.getSnapshot().state.kind).toBe('ready');
    expect(mockFs.get(`${FOLDER}/${file.path}`)?.size).toBe(file.bytes);
  });

  it('reports resumed: false when a discarded partial restarts fresh on the mirror and fails checksum', async () => {
    const fs = jest.requireMock('expo-file-system/legacy');
    mockFs.set(dest, { dir: false, size: 3000 });
    mockStorage.set(
      LOCAL_MODEL_DOWNLOAD_STATE,
      JSON.stringify({
        revision: DEFAULT_LOCAL_MODEL.revision,
        path: file.path,
        selection: { withProjector: false },
        resumeData: '3000',
        appVersion: '2.20.5',
      })
    );
    fs.createDownloadResumable.mockImplementationOnce(
      (_url: string, to: string, _options: object, _progress: unknown, offset?: string) => ({
        downloadAsync: async () => {
          resumeData.push(offset);
          const kept = offset === undefined ? 0 : (mockFs.get(to)?.size ?? 0);
          mockFs.set(to, { dir: false, size: kept + file.bytes });

          return { status: 200, uri: to };
        },
      })
    );
    appendLikeAndroid();
    mockBadHash = file.path;

    await localModelStore.start({ withProjector: false });

    expect(resumeData).toStrictEqual(['3000', undefined]);
    expect(localModelStore.getSnapshot().state).toEqual({ kind: 'failed', reason: 'checksum' });
    expect(reportAiEvent).toHaveBeenCalledWith(
      'local-model-checksum-mismatch',
      expect.objectContaining({ origin: 'download', resumed: false, pausedBuild: undefined })
    );
  });
});

describe('refresh', () => {
  it('finds a complete install on disk', async () => {
    await localModelStore.start({ withProjector: true });
    resetLocalModelStoreForTests();
    expect(localModelStore.getSnapshot().state.kind).toBe('notInstalled');

    await localModelStore.refresh();
    expect(localModelStore.getSnapshot().state.kind).toBe('ready');
    expect(localModelStore.getSnapshot().projectorInstalled).toBe(true);
  });

  it('reads a partial download left by a killed app as interrupted', async () => {
    mockFs.set(`${ROOT}/.partial/${DEFAULT_LOCAL_MODEL.id}@${DEFAULT_LOCAL_MODEL.revision}`, {
      dir: true,
      size: 0,
    });
    mockFs.set(
      `${ROOT}/.partial/${DEFAULT_LOCAL_MODEL.id}@${DEFAULT_LOCAL_MODEL.revision}/LFM2.5-VL-450M-Q4_0.gguf`,
      { dir: false, size: 1000 }
    );
    await localModelStore.refresh();

    expect(localModelStore.getSnapshot().state).toEqual({ kind: 'failed', reason: 'interrupted' });
  });

  it('ignores and cleans up an incomplete install folder with no installed.json', async () => {
    mockFs.set(`${FOLDER}`, { dir: true, size: 0 });
    mockFs.set(`${FOLDER}/LFM2.5-VL-450M-Q4_0.gguf`, { dir: false, size: 5 });
    mockFs.set(
      `${ROOT}/models/.${DEFAULT_LOCAL_MODEL.id}@${DEFAULT_LOCAL_MODEL.revision}.staging/x`,
      {
        dir: false,
        size: 5,
      }
    );
    await localModelStore.refresh();

    expect(localModelStore.getSnapshot().state.kind).toBe('notInstalled');
    expect(await localModelStore.getInstalled()).toBeNull();
    expect([...mockFs.keys()].some((key) => key.startsWith(`${ROOT}/models/`))).toBe(false);
  });

  it('keeps an older revision usable with updateAvailable until replaced by the current one', async () => {
    const oldFolder = `${ROOT}/models/${DEFAULT_LOCAL_MODEL.id}@oldrev`;
    const modelFile = DEFAULT_LOCAL_MODEL.files.find((file) => file.role === 'model')!;
    mockFs.set(oldFolder, { dir: true, size: 0 });
    mockFs.set(`${oldFolder}/${modelFile.path}`, { dir: false, size: modelFile.bytes });
    mockFs.set(`${oldFolder}/installed.json`, {
      dir: false,
      size: 10,
      text: JSON.stringify({
        id: DEFAULT_LOCAL_MODEL.id,
        revision: 'oldrev',
        files: [
          {
            role: 'model',
            path: modelFile.path,
            bytes: modelFile.bytes,
            sha256: modelFile.sha256,
          },
        ],
        installedAt: 100,
      }),
    });

    await localModelStore.refresh();
    expect(localModelStore.getSnapshot()).toMatchObject({
      state: { kind: 'ready', revision: 'oldrev', withProjector: false },
      updateAvailable: true,
      projectorInstalled: false,
    });
    const installedOld = await localModelStore.getInstalled();
    expect(installedOld?.modelPath).toBe(`${oldFolder}/${modelFile.path}`);

    const unloaded: string[] = [];
    registerLocalModelUnloader(async () => {
      unloaded.push('unloaded');
    });
    await localModelStore.start({ withProjector: true });

    expect(unloaded).toEqual(['unloaded']);
    expect(mockFs.has(`${oldFolder}/installed.json`)).toBe(false);
    expect(localModelStore.getSnapshot()).toMatchObject({
      state: { kind: 'ready', revision: DEFAULT_LOCAL_MODEL.revision, withProjector: true },
      updateAvailable: false,
      projectorInstalled: true,
    });
  });

  it('cleans up lingering older revision folders when current revision is already installed', async () => {
    const oldFolder = `${ROOT}/models/${DEFAULT_LOCAL_MODEL.id}@oldrev`;
    const modelFile = DEFAULT_LOCAL_MODEL.files.find((file) => file.role === 'model')!;
    await localModelStore.start({ withProjector: false });
    mockFs.set(oldFolder, { dir: true, size: 0 });
    mockFs.set(`${oldFolder}/installed.json`, {
      dir: false,
      size: 10,
      text: JSON.stringify({
        id: DEFAULT_LOCAL_MODEL.id,
        revision: 'oldrev',
        files: [{ role: 'model', path: modelFile.path, bytes: modelFile.bytes, sha256: 'x' }],
        installedAt: 100,
      }),
    });

    await localModelStore.refresh();
    expect(mockFs.has(`${oldFolder}/installed.json`)).toBe(false);
    expect(localModelStore.getSnapshot().updateAvailable).toBe(false);
  });
});

describe('the label reader an iPhone downloaded with 2.24.11', () => {
  it('stays installed', async () => {
    const folder = `${ROOT}/reader/models/pp-ocrv4@ddf8a0922c6aca34807d71433ac659d88f5d0496`;
    const files = [
      [
        'ch_PP-OCRv4_det_infer.onnx',
        4745517,
        '30a86f5731181461d08021402766601e4302a9b9b9666be8aff402696339cdff',
      ],
      [
        'ch_PP-OCRv4_rec_infer.onnx',
        10822323,
        '06b3e6af6c59a1ba5d53790ed8c2e4b2de389870b6cf5a97f349f3412cb269c0',
      ],
      [
        'ch_ppocr_mobile_v2.0_cls_infer.onnx',
        578966,
        '491843a3c65de46295864c6815e41127eaa812c4dac1e19c6850ec49da9d3640',
      ],
      [
        'ppocr_keys_v1.txt',
        26249,
        '28b2362ad4ab2dc38769aa72feb535e3a9ddb3fd2a7585a05920e6393b1dc7f7',
      ],
    ] as const;
    mockFs.set(folder, { dir: true, size: 0 });
    for (const [path, bytes] of files) {
      mockFs.set(`${folder}/${path}`, { dir: false, size: bytes });
    }

    mockFs.set(`${folder}/installed.json`, {
      dir: false,
      size: 10,
      text: JSON.stringify({
        id: 'pp-ocrv4',
        revision: 'ddf8a0922c6aca34807d71433ac659d88f5d0496',
        files: files.map(([path, bytes, sha256]) => ({ role: 'model', path, bytes, sha256 })),
        installedAt: 100,
      }),
    });

    await installedTextReader.refresh();

    expect(mockFs.has(`${folder}/installed.json`)).toBe(true);
    expect((await installedTextReader.get())?.modelPath).toBe(
      `${folder}/ch_PP-OCRv4_det_infer.onnx`
    );
  });
});

describe('what is installed', () => {
  it('is read from disk once until the store publishes again', async () => {
    await localModelStore.start({ withProjector: false });
    const first = await localModelStore.getInstalled();
    const listing = jest.requireMock('expo-file-system/legacy').readDirectoryAsync as jest.Mock;
    listing.mockClear();

    expect(await localModelStore.getInstalled()).toBe(first);
    expect(listing).not.toHaveBeenCalled();

    await localModelStore.remove();
    expect(await localModelStore.getInstalled()).toBeNull();
  });
});

describe('deleteAllLocalAiModels', () => {
  it('removes both text reader folders with the other local models', async () => {
    const readerFolders = [`${ROOT}/reader/models`, `${ROOT}/reader-large/models`];
    for (const folder of readerFolders) {
      mockFs.set(folder, { dir: true, size: 0 });
      mockFs.set(`${folder}/ch_ppocr_mobile_v2.0_cls_infer.onnx`, { dir: false, size: 4 });
    }

    await deleteAllLocalAiModels();

    for (const folder of readerFolders) {
      expect([...mockFs.keys()].some((key) => key.startsWith(folder))).toBe(false);
    }

    expect(localTextReaderStores.small.getSnapshot().state.kind).toBe('notInstalled');
    expect(localTextReaderStores.large.getSnapshot().state.kind).toBe('notInstalled');
  });
});

describe('the two label readers', () => {
  const { small, large } = localTextReaderStores;
  const noProjector = { withProjector: false };

  // `refresh` queues behind whatever the other store was just told to do.
  const settle = () => installedTextReader.refresh();

  it('replaces the smaller one once the larger one is installed', async () => {
    await small.start(noProjector);
    await settle();
    expect((await installedTextReader.get())?.modelPath).toContain('PP-OCRv4_det');

    await large.start(noProjector);
    await settle();

    expect((await installedTextReader.get())?.modelPath).toContain('PP-OCRv6_small_det');
    expect(await small.getInstalled()).toBeNull();
    expect(small.getSnapshot().state.kind).toBe('notInstalled');
  });

  it('replaces the larger one once the smaller one is installed', async () => {
    await large.start(noProjector);
    await settle();

    await small.start(noProjector);
    await settle();

    expect((await installedTextReader.get())?.modelPath).toContain('PP-OCRv4_det');
    expect(await large.getInstalled()).toBeNull();
  });

  it('keeps the installed one while the other is still downloading', async () => {
    await small.start(noProjector);
    await settle();
    const held = holdNextDownload(async () => ({}));

    const download = large.start(noProjector);
    await held.ready;

    expect((await installedTextReader.get())?.modelPath).toContain('PP-OCRv4_det');
    mockStatus = 500;
    held.finish({ status: 500, uri: '' });
    await download;
    expect(large.getSnapshot().state.kind).toBe('failed');
    await settle();
    expect((await installedTextReader.get())?.modelPath).toContain('PP-OCRv4_det');
  });

  it('stops the other reader downloading', async () => {
    const held = holdNextDownload(async () => ({}));
    const first = large.start(noProjector);
    await held.ready;

    const second = small.start(noProjector);
    await flush();
    held.finish({ status: 200, uri: '' });
    await Promise.all([first, second]);
    await settle();

    expect(large.getSnapshot().state.kind).toBe('notInstalled');
    expect(small.getSnapshot().state.kind).toBe('ready');
  });

  it('leaves the other reader downloading when there is no room for this one', async () => {
    const stop = jest.fn(async () => ({}));
    const held = holdNextDownload(stop);
    const download = small.start(noProjector);
    await held.ready;

    mockFree = 1;
    await large.start(noProjector);
    await flush();

    expect(large.getSnapshot().state).toEqual({ kind: 'failed', reason: 'noSpace' });
    expect(stop).not.toHaveBeenCalled();
    expect(small.getSnapshot().state.kind).toBe('downloading');
    mockStatus = 500;
    held.finish({ status: 500, uri: '' });
    await download;
  });

  it('keeps the new one when it interrupts another download of the installed one', async () => {
    await large.start(noProjector);
    await settle();
    const held = holdNextDownload(async () => ({}));
    const again = large.start(noProjector);
    await held.ready;

    const replacement = small.start(noProjector);
    await flush();
    held.finish({ status: 200, uri: '' });
    await Promise.all([again, replacement]);
    await settle();

    expect(small.getSnapshot().state.kind).toBe('ready');
    expect(await large.getInstalled()).toBeNull();
  });
});

describe('deleteLocalModel and cancel', () => {
  it('unloads the runtime first, then removes everything', async () => {
    const order: string[] = [];
    registerLocalModelUnloader(async () => {
      order.push('unload');
      expect(mockFs.has(`${FOLDER}/installed.json`)).toBe(true);
    });
    await localModelStore.start({ withProjector: true });
    await deleteLocalModel();

    expect(order).toEqual(['unload']);
    expect(localModelStore.getSnapshot().state.kind).toBe('notInstalled');
    expect(await localModelStore.getInstalled()).toBeNull();
    expect([...mockFs.keys()].some((key) => key.includes('/models'))).toBe(false);
  });

  it('cancel leaves nothing behind', async () => {
    await localModelStore.cancel();
    expect(localModelStore.getSnapshot().state.kind).toBe('notInstalled');
  });

  it('cancelling an update preserves the older installed revision', async () => {
    const oldFolder = `${ROOT}/models/${DEFAULT_LOCAL_MODEL.id}@oldrev`;
    const modelFile = DEFAULT_LOCAL_MODEL.files.find((file) => file.role === 'model')!;
    mockFs.set(oldFolder, { dir: true, size: 0 });
    mockFs.set(`${oldFolder}/${modelFile.path}`, { dir: false, size: modelFile.bytes });
    mockFs.set(`${oldFolder}/installed.json`, {
      dir: false,
      size: 10,
      text: JSON.stringify({
        id: DEFAULT_LOCAL_MODEL.id,
        revision: 'oldrev',
        files: [{ role: 'model', path: modelFile.path, bytes: modelFile.bytes, sha256: 'x' }],
        installedAt: 100,
      }),
    });
    await localModelStore.refresh();

    const fs = jest.requireMock('expo-file-system/legacy');
    let finish!: (result: undefined) => void;
    let started!: () => void;
    const ready = new Promise<void>((resolve) => {
      started = resolve;
    });
    fs.createDownloadResumable.mockImplementationOnce((url: string, d: string) => ({
      downloadAsync: () => {
        started();
        return new Promise((resolve) => {
          finish = resolve;
        });
      },
      pauseAsync: async () => {
        finish(undefined);
        return { url, fileUri: d, options: {}, resumeData: 'r' };
      },
    }));

    const download = localModelStore.start({ withProjector: false });
    await ready;
    await localModelStore.cancel();
    await download;

    expect(localModelStore.getSnapshot()).toMatchObject({
      state: { kind: 'ready', revision: 'oldrev', withProjector: false },
      updateAvailable: true,
    });
  });
});

const flush = () => new Promise<void>((resolve) => setImmediate(resolve));

function failNextDownload(outcome: () => { status: number; uri: string }) {
  const fs = jest.requireMock('expo-file-system/legacy');
  fs.createDownloadResumable.mockImplementationOnce((url: string) => ({
    downloadAsync: async () => {
      mockFailedUrls.push(url);

      return outcome();
    },
    pauseAsync: async () => ({}),
  }));
}

function modelDestination() {
  const file = DEFAULT_LOCAL_MODEL.files.find((item) => item.role === 'model')!;

  return {
    file,
    dest: `${ROOT}/.partial/${DEFAULT_LOCAL_MODEL.id}@${DEFAULT_LOCAL_MODEL.revision}/${file.path}`,
  };
}

function holdNextDownload(pauseAsync: () => Promise<unknown>) {
  const fs = jest.requireMock('expo-file-system/legacy');
  const handle = {} as {
    finish: (result: { status: number; uri: string }) => void;
    ready: Promise<void>;
  };
  let started!: () => void;
  handle.ready = new Promise<void>((resolve) => {
    started = resolve;
  });
  fs.createDownloadResumable.mockImplementationOnce(() => ({
    downloadAsync: () => {
      started();

      return new Promise((resolve) => {
        handle.finish = resolve;
      });
    },
    pauseAsync,
  }));

  return handle;
}

function gateNextDelete() {
  const fs = jest.requireMock('expo-file-system/legacy');
  const original = fs.deleteAsync.getMockImplementation();
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  fs.deleteAsync.mockImplementationOnce(async (uri: string) => {
    await gate;

    return original(uri);
  });

  return release;
}

describe('lifecycle operations run one at a time', () => {
  beforeEach(() => {
    (handleError as jest.Mock).mockClear();
  });

  it('a start requested during a delete waits for the delete to finish', async () => {
    await localModelStore.start({ withProjector: false });
    mockUrls.length = 0;
    const release = gateNextDelete();

    const deleting = deleteLocalModel();
    await flush();
    const starting = localModelStore.start({ withProjector: false });
    await flush();
    expect(mockUrls).toHaveLength(0);

    release();
    await Promise.all([deleting, starting]);
    expect(mockUrls).toHaveLength(1);
    expect(localModelStore.getSnapshot().state.kind).toBe('ready');
  });

  it('a refresh requested during a delete reads the disk only after it', async () => {
    await localModelStore.start({ withProjector: false });
    const fs = jest.requireMock('expo-file-system/legacy');
    const release = gateNextDelete();

    const deleting = deleteLocalModel();
    await flush();
    const readsBefore = fs.readDirectoryAsync.mock.calls.length;
    const refreshing = localModelStore.refresh();
    await flush();
    expect(fs.readDirectoryAsync.mock.calls.length).toBe(readsBefore);

    release();
    await Promise.all([deleting, refreshing]);
    expect(localModelStore.getSnapshot().state.kind).toBe('notInstalled');
  });

  it('a pause that lands as the last file finishes still installs, and the store stays usable', async () => {
    const { dest, file } = modelDestination();
    const held = holdNextDownload(async () => ({
      url: '',
      fileUri: dest,
      options: {},
      resumeData: 'late',
    }));
    const download = localModelStore.start({ withProjector: false });
    await held.ready;

    const pause = localModelStore.pause();
    mockFs.set(dest, { dir: false, size: file.bytes });
    held.finish({ status: 200, uri: dest });
    await Promise.all([pause, download]);

    expect(localModelStore.getSnapshot().state.kind).toBe('ready');
    expect(mockStorage.size).toBe(0);

    await deleteLocalModel();
    expect(localModelStore.getSnapshot().state.kind).toBe('notInstalled');
    await localModelStore.start({ withProjector: false });
    expect(localModelStore.getSnapshot().state.kind).toBe('ready');
  });

  it('reports a native pause failure once', async () => {
    const { dest, file } = modelDestination();
    const held = holdNextDownload(async () => {
      throw new Error('pause failed');
    });
    const download = localModelStore.start({ withProjector: false });
    await held.ready;

    const pause = localModelStore.pause();
    await flush();
    mockFs.set(dest, { dir: false, size: file.bytes });
    held.finish({ status: 200, uri: dest });
    await Promise.all([pause, download]);

    expect(handleError).toHaveBeenCalledTimes(1);
    expect(handleError).toHaveBeenCalledWith(expect.any(Error), 'localModels.pause', {
      showSnackbar: false,
    });
    expect(localModelStore.getSnapshot().state.kind).toBe('ready');
  });

  it('reports a native pause failure while cancelling once', async () => {
    const { dest, file } = modelDestination();
    const held = holdNextDownload(async () => {
      throw new Error('pause failed');
    });
    const download = localModelStore.start({ withProjector: false });
    await held.ready;

    const cancelling = localModelStore.cancel();
    await flush();
    mockFs.set(dest, { dir: false, size: file.bytes });
    held.finish({ status: 200, uri: dest });
    await Promise.all([cancelling, download]);

    expect(handleError).toHaveBeenCalledTimes(1);
    expect(handleError).toHaveBeenCalledWith(expect.any(Error), 'localModels.cancel', {
      showSnackbar: false,
    });
    expect(localModelStore.getSnapshot().state.kind).toBe('notInstalled');
  });

  it('reports an unexpected refresh failure once and does not reject', async () => {
    const native = jest.requireMock('@/modules/on-device-ai').onDeviceAiModule;
    native.storageDirectory.mockImplementationOnce(() => {
      throw new Error('storage');
    });

    await expect(localModelStore.refresh()).resolves.toBeUndefined();
    expect(handleError).toHaveBeenCalledTimes(1);
    expect(handleError).toHaveBeenCalledWith(expect.any(Error), 'localModels.refresh', {
      showSnackbar: false,
    });
  });

  it('reports an unexpected delete failure once and does not reject', async () => {
    const native = jest.requireMock('@/modules/on-device-ai').onDeviceAiModule;
    native.storageDirectory.mockImplementationOnce(() => {
      throw new Error('storage');
    });

    await expect(deleteLocalModel()).resolves.toBeUndefined();
    expect(handleError).toHaveBeenCalledTimes(1);
    expect(handleError).toHaveBeenCalledWith(expect.any(Error), 'localModels.delete', {
      showSnackbar: false,
    });
  });

  it('does not report a network failure', async () => {
    failNextDownload(() => {
      throw new Error('Network request failed');
    });
    failNextDownload(() => {
      throw new Error('Network request failed');
    });
    await localModelStore.start({ withProjector: false });

    expect(localModelStore.getSnapshot().state.kind).toBe('failed');
    expect(handleError).not.toHaveBeenCalled();
  });
});

describe('failures are reported', () => {
  beforeEach(() => {
    (handleError as jest.Mock).mockClear();
  });

  it('reports a free-space read failure and resolves null', async () => {
    const fs = jest.requireMock('expo-file-system/legacy');
    const error = new Error('no statfs');
    fs.getFreeDiskStorageAsync.mockRejectedValueOnce(error);

    await expect(getFreeDiskBytes()).resolves.toBeNull();
    expect(handleError).toHaveBeenCalledTimes(1);
    expect(handleError).toHaveBeenCalledWith(error, 'localModels.freeSpace', {
      showSnackbar: false,
    });
  });

  it('shows a stream reset by both sources as a network failure without reporting it', async () => {
    jest.mocked(handleError).mockClear();
    const fs = jest.requireMock('expo-file-system/legacy');
    for (let source = 0; source < 2; source += 1) {
      fs.createDownloadResumable.mockImplementationOnce(() => ({
        downloadAsync: async () => {
          throw new Error('stream was reset: CANCEL');
        },
        pauseAsync: async () => ({}),
      }));
    }

    await localModelStore.start({ withProjector: false });

    expect(localModelStore.getSnapshot().state).toEqual({ kind: 'failed', reason: 'network' });
    expect(handleError).not.toHaveBeenCalled();
  });

  it('reports a corrupt saved download state once and does not reject', async () => {
    mockStorage.set(LOCAL_MODEL_DOWNLOAD_STATE, 'not json{');

    await expect(localModelStore.refresh()).resolves.toBeUndefined();
    expect(handleError).toHaveBeenCalledWith(expect.any(Error), 'localModels.savedDownload', {
      showSnackbar: false,
    });
  });
});
