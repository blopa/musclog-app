import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system/legacy';
import { Platform } from 'react-native';

import type { LocalModelManifest } from '@/constants/localModels';
import {
  ensureDirectory,
  excludeFromBackup,
  listFolders,
  partialUri,
  removeQuietly,
  reportModelFailure,
} from '@/services/localModels/modelFolders';
import {
  canTryNextSource,
  checkSpace,
  filesFor,
  type LocalModelSelection,
  modelFileSources,
  modelMirrorUrl,
  type SpaceCheck,
  totalDownloadBytes,
} from '@/utils/localModels/install';

const PROGRESS_PUBLISH_MS = 250;

type StopRequest = 'pause' | 'cancel';

type FileOrigin = 'huggingface' | 'mirror' | 'disk';

export type DownloadTask = {
  resumable: FileSystem.DownloadResumable | null;
  stop: StopRequest | null;
  reachedStop: boolean;
  handoff: boolean;
  completedFiles: Map<string, FileOrigin>;
  completedBytes: number;
  resumed: { pausedAppVersion: string | null } | null;
  installed: boolean;
  done: Promise<void>;
};

export function createDownloadTask(): DownloadTask {
  return {
    resumable: null,
    stop: null,
    reachedStop: false,
    handoff: false,
    completedFiles: new Map(),
    completedBytes: 0,
    resumed: null,
    installed: false,
    done: Promise.resolve(),
  };
}

export function stopOf(task: DownloadTask): StopRequest | null {
  return task.stop;
}

export function isCancelled(task: DownloadTask): boolean {
  return stopOf(task) === 'cancel';
}

class DownloadStopped extends Error {}

class DownloadSizeError extends Error {
  constructor(received: number, expected: number) {
    super(`Downloaded ${received} of ${expected} bytes`);
  }
}

export class DownloadHttpError extends Error {
  constructor(readonly status: number) {
    super(`HTTP ${status}`);
  }
}

function checkpoint(task: DownloadTask, cancelledOnly = false): void {
  const requested = cancelledOnly ? isCancelled(task) : stopOf(task) !== null;
  if (requested) {
    task.reachedStop = true;
    throw new DownloadStopped();
  }
}

export type SavedDownload = {
  revision: string;
  path: string;
  selection: LocalModelSelection;
  resumeData: string;
  url?: string;
  appVersion?: string;
};

export type SavedDownloadRecord = {
  read(): Promise<SavedDownload | null>;
  write(value: SavedDownload | null): Promise<void>;
};

export function savedDownloadRecord(
  storageKey: string,
  manifest: LocalModelManifest
): SavedDownloadRecord {
  return {
    async read() {
      try {
        const raw = await AsyncStorage.getItem(storageKey);
        const value = raw ? (JSON.parse(raw) as Partial<SavedDownload>) : null;
        if (
          !value ||
          value.revision !== manifest.revision ||
          typeof value.path !== 'string' ||
          typeof value.resumeData !== 'string' ||
          (value.url !== undefined && typeof value.url !== 'string') ||
          (value.appVersion !== undefined && typeof value.appVersion !== 'string') ||
          !value.selection
        ) {
          return null;
        }

        return value as SavedDownload;
      } catch (error) {
        reportModelFailure(error, 'savedDownload');
        return null;
      }
    },
    async write(value) {
      try {
        if (value) {
          await AsyncStorage.setItem(storageKey, JSON.stringify(value));
        } else {
          await AsyncStorage.removeItem(storageKey);
        }
      } catch (error) {
        reportModelFailure(error, 'savedDownload');
      }
    },
  };
}

async function fileSizeOf(uri: string): Promise<number | null> {
  try {
    const info = await FileSystem.getInfoAsync(uri);
    return info.exists && !info.isDirectory && typeof info.size === 'number' ? info.size : null;
  } catch {
    return null;
  }
}

export async function partialBytes(
  root: string,
  manifest: LocalModelManifest,
  selection: LocalModelSelection
): Promise<number> {
  let sum = 0;
  for (const file of filesFor(manifest, selection)) {
    const size = await fileSizeOf(`${partialUri(root, manifest)}/${file.path}`);
    if (size !== null) {
      sum += Math.min(size, file.bytes);
    }
  }

  return sum;
}

export async function checkDownloadSpace(options: {
  freeBytes: number | null;
  root: string | null;
  manifest: LocalModelManifest;
  selection: LocalModelSelection;
  saved: SavedDownloadRecord;
}): Promise<SpaceCheck> {
  const { freeBytes: free, root, manifest, selection, saved: record } = options;
  if (!root || free === null) {
    return checkSpace(free, manifest, selection);
  }

  const saved = await record.read();
  const wanted = filesFor(manifest, selection);
  const wantedPaths = new Set(wanted.map((file) => file.path));
  const partialDir = partialUri(root, manifest);
  let reusable = 0;
  let reclaimable = 0;

  for (const file of wanted) {
    const size = await fileSizeOf(`${partialDir}/${file.path}`);
    if (size === null) {
      continue;
    }

    const isResumable =
      size === file.bytes ||
      (saved?.path === file.path && saved.selection.withProjector === selection.withProjector);
    if (isResumable) {
      reusable += Math.min(size, file.bytes);
    } else {
      reclaimable += size;
    }
  }

  for (const name of await listFolders(partialDir)) {
    if (wantedPaths.has(name)) {
      continue;
    }

    reclaimable += (await fileSizeOf(`${partialDir}/${name}`)) ?? 0;
  }

  const result = checkSpace(free + reusable + reclaimable, manifest, selection);
  return result.enough
    ? result
    : {
        ...result,
        freeBytes: free,
        neededBytes: Math.max(0, result.neededBytes - reusable - reclaimable),
      };
}

type DownloadFilesOptions = {
  root: string;
  manifest: LocalModelManifest;
  selection: LocalModelSelection;
  task: DownloadTask;
  saved: SavedDownloadRecord;
  isCurrent: () => boolean;
  onProgress: (receivedBytes: number, totalBytes: number) => void;
};

export async function downloadFiles(options: DownloadFilesOptions): Promise<'done' | 'stopped'> {
  try {
    await downloadUntilStopped(options);

    return 'done';
  } catch (error) {
    if (error instanceof DownloadStopped) {
      return 'stopped';
    }

    throw error;
  }
}

// expo-file-system on Android appends to the destination from whatever offset it is given, and
// iOS resume data is an opaque blob whose bytes live outside the destination.
function resumeDataFor(saved: SavedDownload, onDisk: number, fileBytes: number) {
  if (Platform.OS !== 'android') {
    return saved.resumeData;
  }

  return onDisk > 0 && onDisk < fileBytes ? String(onDisk) : undefined;
}

async function downloadUntilStopped({
  root,
  manifest,
  selection,
  task,
  saved: record,
  isCurrent,
  onProgress,
}: DownloadFilesOptions): Promise<void> {
  const dir = partialUri(root, manifest);
  await ensureDirectory(dir);
  await excludeFromBackup(root);
  checkpoint(task);

  const wanted = filesFor(manifest, selection);
  const wantedPaths = new Set(wanted.map((file) => file.path));
  for (const name of await listFolders(dir)) {
    if (!wantedPaths.has(name)) {
      await removeQuietly(`${dir}/${name}`);
    }
  }

  checkpoint(task);

  const total = totalDownloadBytes(manifest, selection);
  let completed = 0;
  let lastPublish = 0;
  const completeFile = (path: string, bytes: number, origin: FileOrigin) => {
    task.completedFiles.set(path, origin);
    completed += bytes;
    task.completedBytes = completed;
  };

  for (const file of wanted) {
    checkpoint(task);

    const destination = `${dir}/${file.path}`;
    const existing = await FileSystem.getInfoAsync(destination);
    checkpoint(task);

    if (existing.exists && !existing.isDirectory && existing.size === file.bytes) {
      completeFile(file.path, file.bytes, 'disk');
      onProgress(completed, total);
      continue;
    }

    const saved = await record.read();
    checkpoint(task);

    const resume =
      saved &&
      saved.path === file.path &&
      saved.selection.withProjector === selection.withProjector &&
      saved.resumeData
        ? saved
        : null;
    const onDisk = existing.exists && !existing.isDirectory ? existing.size : 0;
    const resumeData = resume ? resumeDataFor(resume, onDisk, file.bytes) : undefined;
    if (resumeData === undefined && existing.exists) {
      await removeQuietly(destination);
    }

    checkpoint(task);

    const sources = modelFileSources(manifest, file, resume?.url);
    let origin: FileOrigin = 'huggingface';
    for (const [index, url] of sources.entries()) {
      if (index > 0) {
        await removeQuietly(destination);
        checkpoint(task);
      }

      const attemptResumeData = index === 0 ? resumeData : undefined;
      try {
        await fetchFile({
          url,
          destination,
          resumeData: attemptResumeData,
          task,
          onBytes: (written) => {
            const now = Date.now();
            if (isCurrent() && stopOf(task) === null && now - lastPublish >= PROGRESS_PUBLISH_MS) {
              lastPublish = now;
              onProgress(Math.min(total, completed + written), total);
            }
          },
        });

        await requireWholeFile(destination, file.bytes, task);
        origin = url === modelMirrorUrl(manifest, file) ? 'mirror' : 'huggingface';

        if (attemptResumeData !== undefined) {
          task.resumed = { pausedAppVersion: resume?.appVersion ?? null };
        }

        break;
      } catch (error) {
        checkpoint(task);
        const isLast = index === sources.length - 1;
        const nextSourceMayWork =
          error instanceof DownloadHttpError ||
          canTryNextSource(error instanceof Error ? error.message : String(error));
        if (isLast || error instanceof DownloadStopped || !nextSourceMayWork) {
          throw error;
        }
      }
    }

    await record.write(null);
    checkpoint(task, true);

    completeFile(file.path, file.bytes, origin);
    if (stopOf(task) !== 'pause') {
      onProgress(completed, total);
    }
  }
}

async function requireWholeFile(
  destination: string,
  expected: number,
  task: DownloadTask
): Promise<void> {
  const size = await fileSizeOf(destination);
  if (size === null || size === expected) {
    return;
  }

  checkpoint(task);
  await removeQuietly(destination);
  throw new DownloadSizeError(size, expected);
}

async function fetchFile({
  url,
  destination,
  resumeData,
  task,
  onBytes,
}: {
  url: string;
  destination: string;
  resumeData: string | undefined;
  task: DownloadTask;
  onBytes: (written: number) => void;
}): Promise<void> {
  const resumable = FileSystem.createDownloadResumable(
    url,
    destination,
    {},
    (progress) => onBytes(progress.totalBytesWritten),
    resumeData
  );
  task.resumable = resumable;

  let result: FileSystem.FileSystemDownloadResult | undefined;
  try {
    result = await resumable.downloadAsync();
  } finally {
    if (task.resumable === resumable) {
      task.resumable = null;
    }
  }

  checkpoint(task, true);

  if (!result) {
    checkpoint(task);
    throw new DownloadHttpError(0);
  }

  // Android's expo-file-system opens the destination in append mode whenever resumeData is set,
  // so a 200 OK (full body) appends onto the partial file and corrupts it.
  const expectedPartial = Platform.OS === 'android' && resumeData !== undefined;
  const okStatus = expectedPartial
    ? result.status === 206
    : result.status >= 200 && result.status < 300;

  if (!okStatus) {
    await removeQuietly(destination);
    checkpoint(task);
    throw new DownloadHttpError(result.status);
  }
}
