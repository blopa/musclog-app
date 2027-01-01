import * as FileSystem from 'expo-file-system/legacy';

import {
  DEFAULT_LOCAL_MODEL,
  LOCAL_TEXT_MODEL,
  type LocalModelManifest,
  TEXT_READER_MODELS,
  type TextReaderId,
  VOICE_ROUTER_MODEL,
} from '@/constants/localModels';
import {
  LARGE_TEXT_READER_MODEL_DOWNLOAD_STATE,
  LOCAL_MODEL_DOWNLOAD_STATE,
  LOCAL_ROUTER_MODEL_DOWNLOAD_STATE,
  LOCAL_TEXT_MODEL_DOWNLOAD_STATE,
  SPEECH_BASE_MODEL_DOWNLOAD_STATE,
  SPEECH_SMALL_MODEL_DOWNLOAD_STATE,
  SPEECH_TINY_MODEL_DOWNLOAD_STATE,
  TEXT_READER_MODEL_DOWNLOAD_STATE,
} from '@/constants/misc';
import { SPEECH_MODELS, type SpeechModelId } from '@/constants/speechModels';
import { onDeviceAiModule } from '@/modules/on-device-ai';
import { inspectDisk } from '@/services/localModels/modelDiskScan';
import {
  checkDownloadSpace,
  createDownloadTask,
  downloadFiles,
  DownloadHttpError,
  type DownloadTask,
  isCancelled,
  partialBytes,
  savedDownloadRecord,
  stopOf,
} from '@/services/localModels/modelDownload';
import {
  ensureDirectory,
  importUri,
  type InstalledLocalModel,
  modelPathsFromRecord,
  modelsUri,
  partialUri,
  removeQuietly,
  reportModelFailure,
  rootUri,
  scanModels,
} from '@/services/localModels/modelFolders';
import { ChecksumError, verifyAndInstall } from '@/services/localModels/modelInstall';
import { reportAiEvent } from '@/utils/aiTelemetry';
import { getAppVersion } from '@/utils/appVersion';
import { createListeners } from '@/utils/createListeners';
import { inBackground } from '@/utils/inBackground';
import {
  type ImportMatchFailure,
  type MatchedModelFile,
  matchPickedFiles,
  type PickedModelFile,
} from '@/utils/localModels/importMatch';
import {
  checkSpace,
  classifyDownloadFailure,
  DEFAULT_LOCAL_MODEL_SELECTION,
  installFolderName,
  isPublishedModel,
  type LocalModelFailure,
  type LocalModelInstallState,
  type LocalModelSelection,
  NETWORK_MESSAGE,
  NOT_INSTALLED,
  type SpaceCheck,
  totalDownloadBytes,
} from '@/utils/localModels/install';
import { createSerialQueue } from '@/utils/serialQueue';

export type LocalModelSnapshot = {
  supported: boolean;
  state: LocalModelInstallState;
  selection: LocalModelSelection;
  updateAvailable: boolean;
  projectorInstalled: boolean;
};

export async function getFreeDiskBytes(): Promise<number | null> {
  try {
    return await FileSystem.getFreeDiskStorageAsync();
  } catch (error) {
    reportModelFailure(error, 'freeSpace');
    return null;
  }
}

let unloadRuntime: (() => Promise<void>) | null = null;

async function unloadRuntimeQuietly(): Promise<void> {
  try {
    await unloadRuntime?.();
  } catch (error) {
    reportModelFailure(error, 'unload');
  }
}

type LocalModelStoreConfig = {
  manifest: LocalModelManifest;
  subfolder: string | null;
  downloadStateKey: string;
  defaultSelection: LocalModelSelection;
  currentRevisionOnly?: boolean;
  unload?: () => Promise<void>;
};

export type LocalModelStore = {
  readonly manifest: LocalModelManifest;
  getSnapshot(): LocalModelSnapshot;
  subscribe(listener: () => void): () => void;
  refresh(): Promise<void>;
  getInstalled(): Promise<InstalledLocalModel | null>;
  getSpaceCheck(selection: LocalModelSelection): Promise<SpaceCheck>;
  start(selection?: LocalModelSelection): Promise<void>;
  pause(): Promise<void>;
  resume(): Promise<void>;
  cancel(): Promise<void>;
  remove(): Promise<void>;
  importFiles(picked: readonly PickedModelFile[]): Promise<ImportResult>;
};

type JobRefusal = 'busy' | 'unsupported' | 'storage';

export type ImportRefusal = ImportMatchFailure | JobRefusal | 'noSpace';

export type ImportResult = { ok: true } | { ok: false; reason: ImportRefusal };

type LocalModelStoreInternals = LocalModelStore & {
  transfer(selection?: LocalModelSelection): Promise<boolean>;
  transferFiles(
    picked: readonly PickedModelFile[]
  ): Promise<{ result: ImportResult; installed: Promise<boolean> }>;
  removeAfter(beforeFiles: () => Promise<void>): Promise<void>;
  resetForTests(): void;
};

function createLocalModelStore(config: LocalModelStoreConfig): LocalModelStoreInternals {
  const { manifest } = config;
  const published = isPublishedModel(manifest);

  async function unloadQuietly(): Promise<void> {
    if (!config.unload) {
      await unloadRuntimeQuietly();
      return;
    }

    try {
      await config.unload();
    } catch (error) {
      reportModelFailure(error, 'unload');
    }
  }

  let snapshot: LocalModelSnapshot = {
    supported: onDeviceAiModule !== null && published,
    state: NOT_INSTALLED,
    selection: config.defaultSelection,
    updateAvailable: false,
    projectorInstalled: false,
  };

  const { subscribe, notify, clear: clearListeners } = createListeners();

  let running: DownloadTask | null = null;
  const queue = createSerialQueue();
  const saved = savedDownloadRecord(config.downloadStateKey, manifest);

  function enqueue<T>(operation: () => Promise<T>): Promise<T> {
    return queue.run(operation);
  }

  function publish(patch: Partial<LocalModelSnapshot>) {
    snapshot = { ...snapshot, ...patch };
    notify();
  }

  function baseUri(): string | null {
    const root = rootUri();
    if (!root) {
      return null;
    }

    return config.subfolder ? `${root}/${config.subfolder}` : root;
  }

  async function scanDisk(): Promise<void> {
    const root = baseUri();
    if (!root || !published) {
      publish({ supported: false, state: NOT_INSTALLED });

      return;
    }

    const found = await inspectDisk({
      root,
      manifest,
      selection: snapshot.selection,
      saved,
      unload: unloadQuietly,
    });
    publish({ supported: true, ...found });
  }

  function refresh(): Promise<void> {
    return enqueue(async () => {
      try {
        if (running) {
          return;
        }

        await scanDisk();
      } catch (error) {
        reportModelFailure(error, 'refresh');
      }
    });
  }

  async function getInstalled(): Promise<InstalledLocalModel | null> {
    const root = baseUri();
    if (!root) {
      return null;
    }

    const modelsDir = modelsUri(root);
    const { current, older, olderFolder } = await scanModels(modelsDir, manifest);
    if (current) {
      return modelPathsFromRecord(`${modelsDir}/${installFolderName(current)}`, current, manifest);
    }

    return olderFolder && !config.currentRevisionOnly
      ? modelPathsFromRecord(`${modelsDir}/${olderFolder}`, older, manifest)
      : null;
  }

  async function getSpaceCheck(selection: LocalModelSelection): Promise<SpaceCheck> {
    const freeBytes = await getFreeDiskBytes();
    try {
      return await checkDownloadSpace({
        freeBytes,
        root: baseUri(),
        manifest,
        selection,
        saved,
      });
    } catch (error) {
      reportModelFailure(error, 'spaceCheck');
      return checkSpace(freeBytes, manifest, selection);
    }
  }

  function fail(reason: LocalModelFailure) {
    publish({ state: { kind: 'failed', reason } });
  }

  function failChecksum(error: ChecksumError, origin: 'download' | 'import', task?: DownloadTask) {
    fail('checksum');
    reportAiEvent('local-model-checksum-mismatch', {
      model: manifest.id,
      revision: manifest.revision,
      file: error.path,
      origin,
      source: task?.completedFiles.get(error.path),
      resumed: task ? task.resumed !== null : undefined,
      pausedBuild: task?.resumed ? (task.resumed.pausedAppVersion ?? 'unknown') : undefined,
    });
  }

  function admissionRoot(operation: string): { root: string } | { refused: JobRefusal } {
    if (running) {
      return { refused: 'busy' };
    }

    let root: string | null;
    try {
      root = baseUri();
    } catch (error) {
      reportModelFailure(error, operation);
      return { refused: 'storage' };
    }

    return root && onDeviceAiModule && published ? { root } : { refused: 'unsupported' };
  }

  async function admitDownload(selection: LocalModelSelection): Promise<DownloadTask | null> {
    const admission = admissionRoot('download');
    if ('refused' in admission) {
      if (admission.refused === 'storage') {
        fail('storage');
      } else if (admission.refused === 'unsupported') {
        publish({ supported: false });
      }

      return null;
    }

    const { root } = admission;
    const task = createDownloadTask();
    running = task;
    task.done = runLocalModelDownload(root, selection, task);

    return task;
  }

  async function transfer(selection: LocalModelSelection = snapshot.selection): Promise<boolean> {
    const task = await enqueue(() => admitDownload(selection));
    await task?.done;

    return task?.installed ?? false;
  }

  async function start(selection?: LocalModelSelection): Promise<void> {
    await transfer(selection);
  }

  async function runLocalModelDownload(
    root: string,
    selection: LocalModelSelection,
    task: DownloadTask
  ): Promise<void> {
    try {
      const space = await getSpaceCheck(selection);
      if (stopOf(task) !== null) {
        return;
      }

      if (!space.enough) {
        publish({ selection });
        fail('noSpace');
        return;
      }

      publish({
        selection,
        state: {
          kind: 'downloading',
          receivedBytes: 0,
          totalBytes: totalDownloadBytes(manifest, selection),
        },
      });
      const outcome = await downloadFiles({
        root,
        manifest,
        selection,
        task,
        saved,
        isCurrent: () => running === task,
        onProgress: (receivedBytes, totalBytes) =>
          publish({ state: { kind: 'downloading', receivedBytes, totalBytes } }),
      });
      if (outcome === 'done' && !isCancelled(task)) {
        if (stopOf(task) === 'pause') {
          task.stop = null;
        }

        task.resumable = null;
        await verifyAndInstall({
          root,
          manifest,
          selection,
          sourceDir: partialUri(root, manifest),
          isCancelled: () => isCancelled(task),
          releaseSource: async () => {
            await removeQuietly(`${root}/.partial`);
            await saved.write(null);
          },
          unload: unloadQuietly,
          onPhase: (kind) => publish({ state: { kind } }),
        });
        if (isCancelled(task)) {
          return;
        }

        task.installed = true;
        try {
          await scanDisk();
        } catch (error) {
          reportModelFailure(error, 'refresh');
        }
      }
    } catch (error) {
      if (stopOf(task) === null) {
        if (error instanceof ChecksumError) {
          failChecksum(error, 'download', task);
        } else {
          const status = error instanceof DownloadHttpError ? error.status : null;
          const message = error instanceof Error ? error.message : String(error);
          const reason = classifyDownloadFailure(status, message);
          fail(reason);
          if (reason !== 'noSpace' && !NETWORK_MESSAGE.test(message)) {
            reportModelFailure(error, 'download');
          }
        }
      }
    } finally {
      task.handoff = stopOf(task) !== null;
      if (!task.handoff && running === task) {
        running = null;
      }
    }
  }

  async function publishPaused(task: DownloadTask): Promise<void> {
    const root = baseUri();
    const diskBytes = root ? await partialBytes(root, manifest, snapshot.selection) : 0;
    const snapshotReceived =
      snapshot.state.kind === 'downloading' ? snapshot.state.receivedBytes : 0;
    const total = totalDownloadBytes(manifest, snapshot.selection);
    const received = Math.min(total, Math.max(snapshotReceived, task.completedBytes, diskBytes));

    publish({
      state: {
        kind: 'paused',
        receivedBytes: received,
        totalBytes: total,
      },
    });
  }

  type PauseState = Awaited<ReturnType<FileSystem.DownloadResumable['pauseAsync']>>;

  async function finishPause(task: DownloadTask, state: PauseState | null): Promise<void> {
    if (running !== task || stopOf(task) !== 'pause') {
      return;
    }

    try {
      const filePath = state?.fileUri.split('/').pop() ?? '';
      if (state?.resumeData && !task.completedFiles.has(filePath)) {
        await saved.write({
          revision: manifest.revision,
          path: filePath,
          selection: snapshot.selection,
          resumeData: state.resumeData,
          url: state.url,
          appVersion: getAppVersion(),
        });
      }

      await publishPaused(task);
    } catch (error) {
      reportModelFailure(error, 'pause');
    } finally {
      if (running === task) {
        running = null;
      }
    }
  }

  async function pause(): Promise<void> {
    const task = running;
    const resumable = task?.resumable;
    if (!task || !resumable || stopOf(task) !== null) {
      return;
    }

    task.stop = 'pause';
    let state: PauseState | null = null;
    try {
      state = await resumable.pauseAsync();
    } catch (error) {
      if (!task.reachedStop && stopOf(task) === 'pause') {
        task.stop = null;
      }

      if (task.resumable === resumable) {
        reportModelFailure(error, 'pause');
      }
    }

    await task.done;
    if (task.handoff && stopOf(task) === 'pause') {
      await enqueue(() => finishPause(task, state));
    }
  }

  async function transferFiles(picked: readonly PickedModelFile[]) {
    const admitted = await enqueue(() => admitImport(picked));
    if (typeof admitted === 'string') {
      const result: ImportResult = { ok: false, reason: admitted };

      return { result, installed: Promise.resolve(false) };
    }

    const result: ImportResult = { ok: true };

    return { result, installed: admitted.done.then(() => admitted.installed) };
  }

  async function importFiles(picked: readonly PickedModelFile[]): Promise<ImportResult> {
    return (await transferFiles(picked)).result;
  }

  async function admitImport(
    picked: readonly PickedModelFile[]
  ): Promise<DownloadTask | ImportRefusal> {
    const admission = admissionRoot('import');
    if ('refused' in admission) {
      return admission.refused;
    }

    const match = matchPickedFiles(manifest, picked);
    if (!match.ok) {
      return match.reason;
    }

    const space = await getSpaceCheck(match.selection);
    if (!space.enough) {
      return 'noSpace';
    }

    const task = createDownloadTask();
    running = task;
    task.done = runImport(admission.root, match.selection, match.matched, task);

    return task;
  }

  async function runImport(
    root: string,
    selection: LocalModelSelection,
    matched: readonly MatchedModelFile[],
    task: DownloadTask
  ): Promise<void> {
    const sourceDir = importUri(root, manifest);
    const releaseSource = () => removeQuietly(`${root}/.import`);
    const totalBytes = matched.reduce((sum, { file }) => sum + file.bytes, 0);
    publish({ selection, state: { kind: 'importing', receivedBytes: 0, totalBytes } });
    try {
      await releaseSource();
      await ensureDirectory(sourceDir);
      let receivedBytes = 0;
      for (const { picked, file } of matched) {
        if (isCancelled(task)) {
          return;
        }

        await FileSystem.copyAsync({ from: picked.uri, to: `${sourceDir}/${file.path}` });
        receivedBytes += file.bytes;
        publish({ state: { kind: 'importing', receivedBytes, totalBytes } });
      }

      await verifyAndInstall({
        root,
        manifest,
        selection,
        sourceDir,
        isCancelled: () => isCancelled(task),
        releaseSource,
        unload: unloadQuietly,
        onPhase: (kind) => publish({ state: { kind } }),
      });
      task.installed = !isCancelled(task);
      await scanDisk();
    } catch (error) {
      await releaseSource();
      if (isCancelled(task)) {
        return;
      }

      if (error instanceof ChecksumError) {
        failChecksum(error, 'import');
      } else {
        fail('storage');
        reportModelFailure(error, 'import');
      }
    } finally {
      if (running === task) {
        running = null;
      }
    }
  }

  async function resume(): Promise<void> {
    await start(snapshot.selection);
  }

  async function removeDownloadLeftovers(root: string) {
    const folderName = installFolderName(manifest);
    await removeQuietly(`${modelsUri(root)}/.${folderName}.staging`);
    if (snapshot.state.kind === 'installing') {
      await removeQuietly(`${modelsUri(root)}/${folderName}`);
    }

    await removeQuietly(`${root}/.partial`);
    await removeQuietly(`${root}/.import`);
    await saved.write(null);
  }

  async function stopForCancel(task: DownloadTask, operation: string): Promise<void> {
    task.stop = 'cancel';
    const resumable = task.resumable;
    if (resumable) {
      try {
        await resumable.pauseAsync();
      } catch (error) {
        if (task.resumable === resumable) {
          reportModelFailure(error, operation);
        }
      }
    }

    await task.done;
  }

  async function cancel(): Promise<void> {
    const task = await enqueue(async () => running);
    if (task) {
      if (isCancelled(task)) {
        return;
      }

      await stopForCancel(task, 'cancel');
    }

    await enqueue(async () => {
      if (running && running !== task) {
        return;
      }

      try {
        const root = baseUri();
        if (root) {
          await removeDownloadLeftovers(root);
        } else {
          await saved.write(null);
        }

        running = null;
        await scanDisk();
      } catch (error) {
        reportModelFailure(error, 'cancel');
      }
    });
  }

  function removeAfter(beforeFiles: () => Promise<void>): Promise<void> {
    return enqueue(async () => {
      const task = running;
      try {
        const root = baseUri();
        if (!root) {
          return;
        }

        if (task) {
          await stopForCancel(task, 'delete');
        }

        await beforeFiles();
        await removeQuietly(modelsUri(root));
        await removeQuietly(`${root}/.partial`);
        await removeQuietly(`${root}/.import`);
        await saved.write(null);
        publish({ state: NOT_INSTALLED, updateAvailable: false, projectorInstalled: false });
      } catch (error) {
        reportModelFailure(error, 'delete');
      } finally {
        if (task && running === task) {
          running = null;
        }
      }
    });
  }

  return {
    manifest,
    getSnapshot: () => snapshot,
    subscribe,
    refresh,
    getInstalled,
    getSpaceCheck,
    start,
    pause,
    resume,
    transfer,
    transferFiles,
    cancel,
    remove: () => removeAfter(unloadQuietly),
    importFiles,
    removeAfter,
    resetForTests() {
      running = null;
      queue.reset();
      clearListeners();
      snapshot = {
        supported: onDeviceAiModule !== null && published,
        state: NOT_INSTALLED,
        selection: config.defaultSelection,
        updateAvailable: false,
        projectorInstalled: false,
      };
    },
  };
}

const mainStore = createLocalModelStore({
  manifest: DEFAULT_LOCAL_MODEL,
  subfolder: null,
  downloadStateKey: LOCAL_MODEL_DOWNLOAD_STATE,
  defaultSelection: DEFAULT_LOCAL_MODEL_SELECTION,
});

const textStore = createLocalModelStore({
  manifest: LOCAL_TEXT_MODEL,
  subfolder: 'text',
  downloadStateKey: LOCAL_TEXT_MODEL_DOWNLOAD_STATE,
  defaultSelection: { withProjector: false },
});

const routerStore = createLocalModelStore({
  manifest: VOICE_ROUTER_MODEL,
  subfolder: 'router',
  downloadStateKey: LOCAL_ROUTER_MODEL_DOWNLOAD_STATE,
  defaultSelection: { withProjector: false },
  currentRevisionOnly: true,
});

function createSpeechStore(id: SpeechModelId, downloadStateKey: string): LocalModelStoreInternals {
  return createLocalModelStore({
    manifest: SPEECH_MODELS[id],
    subfolder: `speech-${id}`,
    downloadStateKey,
    defaultSelection: { withProjector: false },
    currentRevisionOnly: true,
    unload: () =>
      (
        require('@/services/speech/localSpeechRuntime') as typeof import('@/services/speech/localSpeechRuntime')
      ).localSpeechRuntime.release(),
  });
}

const speechStores: Record<SpeechModelId, LocalModelStoreInternals> = {
  tiny: createSpeechStore('tiny', SPEECH_TINY_MODEL_DOWNLOAD_STATE),
  base: createSpeechStore('base', SPEECH_BASE_MODEL_DOWNLOAD_STATE),
  small: createSpeechStore('small', SPEECH_SMALL_MODEL_DOWNLOAD_STATE),
};

function keepingOnlyOne(
  self: LocalModelStoreInternals,
  other: () => LocalModelStoreInternals
): LocalModelStoreInternals {
  const stopOther = () => inBackground(other().cancel(), 'textReader.cancel');
  const replaceOther = async (installed: Promise<boolean>) => {
    if (await installed) {
      await other().remove();
    }
  };

  const start = async (selection?: LocalModelSelection) => {
    stopOther();
    const installed = self.transfer(selection);
    inBackground(replaceOther(installed), 'textReader.replace');
    await installed;
  };

  return {
    ...self,
    start,
    resume: () => start(self.getSnapshot().selection),
    importFiles: async (picked) => {
      const { result, installed } = await self.transferFiles(picked);
      if (result.ok) {
        stopOther();
        inBackground(replaceOther(installed), 'textReader.replace');
      }

      return result;
    },
  };
}

function releaseTextReader(): Promise<void> {
  const reader =
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- lazy: the reader imports this store
    require('@/services/downloadedTextReader') as typeof import('@/services/downloadedTextReader');

  return reader.releaseDownloadedReader();
}

function createTextReaderStore(
  id: TextReaderId,
  other: TextReaderId,
  subfolder: string,
  downloadStateKey: string
): LocalModelStoreInternals {
  const store = createLocalModelStore({
    manifest: TEXT_READER_MODELS[id],
    subfolder,
    downloadStateKey,
    defaultSelection: { withProjector: false },
    unload: releaseTextReader,
  });

  return keepingOnlyOne(store, () => textReaderStores[other]);
}

// `reader` is where 2.24.11 installed the small one.
const textReaderStores: Record<TextReaderId, LocalModelStoreInternals> = {
  large: createTextReaderStore(
    'large',
    'small',
    'reader-large',
    LARGE_TEXT_READER_MODEL_DOWNLOAD_STATE
  ),
  small: createTextReaderStore('small', 'large', 'reader', TEXT_READER_MODEL_DOWNLOAD_STATE),
};

const stores = [
  mainStore,
  textStore,
  routerStore,
  ...Object.values(textReaderStores),
  ...Object.values(speechStores),
];

export const localModelStore: LocalModelStore = mainStore;

export const localTextModelStore: LocalModelStore = textStore;

export const localRouterStore: LocalModelStore = routerStore;

export const localSpeechModelStores: Record<SpeechModelId, LocalModelStore> = speechStores;

export const localTextReaderStores: Record<TextReaderId, LocalModelStore> = textReaderStores;

export function registerLocalModelUnloader(fn: () => Promise<void>) {
  unloadRuntime = fn;
}

export function getLocalModelRoot(): string | null {
  return rootUri();
}

export function deleteLocalModel(): Promise<void> {
  let unloading: Promise<void> | undefined;
  const unloadOnce = () => (unloading ??= unloadRuntimeQuietly());
  const textRemoved = textStore.removeAfter(unloadOnce);

  return mainStore.removeAfter(async () => {
    await unloadOnce();
    await textRemoved;
  });
}

export async function deleteAllLocalAiModels(): Promise<void> {
  await Promise.all([
    deleteLocalModel(),
    routerStore.remove(),
    ...Object.values(textReaderStores).map((store) => store.remove()),
  ]);
}

export function resetLocalModelStoreForTests() {
  unloadRuntime = null;
  for (const store of stores) {
    store.resetForTests();
  }
}
