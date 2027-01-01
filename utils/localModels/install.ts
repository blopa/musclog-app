import type { LocalModelFile, LocalModelManifest } from '@/constants/localModels';
import {
  LOCAL_MODEL_FREE_SPACE_MARGIN_BYTES,
  LOCAL_MODEL_MIRROR_ORIGIN,
} from '@/constants/localModels';

export type LocalModelFailure =
  'noSpace' | 'network' | 'checksum' | 'interrupted' | 'http' | 'storage';

export type LocalModelTransferState = {
  kind: 'downloading' | 'paused' | 'importing';
  receivedBytes: number;
  totalBytes: number;
};

export type LocalModelInstallState =
  | { kind: 'notInstalled' }
  | LocalModelTransferState
  | { kind: 'verifying' }
  | { kind: 'installing' }
  | { kind: 'ready'; revision: string; withProjector: boolean }
  | { kind: 'failed'; reason: LocalModelFailure };

export const NOT_INSTALLED: LocalModelInstallState = { kind: 'notInstalled' };

export function isTransferState(state: LocalModelInstallState): state is LocalModelTransferState {
  return state.kind === 'downloading' || state.kind === 'paused' || state.kind === 'importing';
}

export type LocalModelSelection = { withProjector: boolean };

export function isModelInstalled({
  state,
  updateAvailable,
}: {
  state: LocalModelInstallState;
  updateAvailable: boolean;
}): boolean {
  return state.kind === 'ready' || updateAvailable;
}

export const DEFAULT_LOCAL_MODEL_SELECTION: LocalModelSelection = { withProjector: true };

export function filesFor(
  manifest: LocalModelManifest,
  selection: LocalModelSelection
): LocalModelFile[] {
  return manifest.files.filter((file) => !file.optional || selection.withProjector);
}

export function totalDownloadBytes(
  manifest: LocalModelManifest,
  selection: LocalModelSelection
): number {
  return filesFor(manifest, selection).reduce((sum, file) => sum + file.bytes, 0);
}

export function isPublishedModel(manifest: Pick<LocalModelManifest, 'repo' | 'revision'>): boolean {
  return manifest.repo.includes('/') && /^[0-9a-f]{40}$/.test(manifest.revision);
}

export function modelRevisionPageUrl(
  manifest: Pick<LocalModelManifest, 'repo' | 'revision'>
): string {
  return `https://huggingface.co/${manifest.repo}/tree/${manifest.revision}`;
}

export function modelFileUrl(manifest: LocalModelManifest, file: LocalModelFile): string {
  return `https://huggingface.co/${manifest.repo}/resolve/${manifest.revision}/${encodeURI(file.path)}`;
}

export function modelMirrorKey(
  manifest: Pick<LocalModelManifest, 'repo' | 'revision'>,
  file: Pick<LocalModelFile, 'path'>
): string {
  return `${manifest.repo}/${manifest.revision}/${file.path}`;
}

export function modelMirrorUrl(manifest: LocalModelManifest, file: LocalModelFile): string {
  return `${LOCAL_MODEL_MIRROR_ORIGIN}/${encodeURI(modelMirrorKey(manifest, file))}`;
}

export function modelFileSources(
  manifest: LocalModelManifest,
  file: LocalModelFile,
  resumeUrl?: string | null
): string[] {
  const sources = [modelFileUrl(manifest, file), modelMirrorUrl(manifest, file)];
  if (!resumeUrl || !sources.includes(resumeUrl)) {
    return sources;
  }

  return [resumeUrl, ...sources.filter((url) => url !== resumeUrl)];
}

export function requiredFreeBytes(
  manifest: LocalModelManifest,
  selection: LocalModelSelection
): number {
  return totalDownloadBytes(manifest, selection) + LOCAL_MODEL_FREE_SPACE_MARGIN_BYTES;
}

export type SpaceCheck =
  { enough: true } | { enough: false; neededBytes: number; freeBytes: number };

export function checkSpace(
  freeBytes: number | null | undefined,
  manifest: LocalModelManifest,
  selection: LocalModelSelection
): SpaceCheck {
  if (typeof freeBytes !== 'number' || !Number.isFinite(freeBytes)) {
    return { enough: true };
  }

  const neededBytes = requiredFreeBytes(manifest, selection);

  return freeBytes >= neededBytes ? { enough: true } : { enough: false, neededBytes, freeBytes };
}

export function downloadFraction(receivedBytes: number, totalBytes: number): number {
  if (!(totalBytes > 0) || !(receivedBytes > 0)) {
    return 0;
  }

  return Math.min(1, receivedBytes / totalBytes);
}

export type InstalledRecord = {
  id: string;
  revision: string;
  files: { role: LocalModelFile['role']; path: string; bytes: number; sha256: string }[];
  installedAt: number;
};

export function buildInstalledRecord(
  manifest: LocalModelManifest,
  selection: LocalModelSelection,
  installedAt: number
): InstalledRecord {
  return {
    id: manifest.id,
    revision: manifest.revision,
    files: filesFor(manifest, selection).map(({ role, path, bytes, sha256 }) => ({
      role,
      path,
      bytes,
      sha256,
    })),
    installedAt,
  };
}

export function isSafeInstallPath(path: string): boolean {
  if (!path || path.startsWith('/') || path.includes('\\') || path.includes('://')) {
    return false;
  }

  return !path.split('/').includes('..');
}

export function parseInstalledRecord(text: string | null | undefined): InstalledRecord | null {
  if (!text) {
    return null;
  }

  try {
    const value = JSON.parse(text) as Partial<InstalledRecord> | null;
    if (
      !value ||
      typeof value.id !== 'string' ||
      typeof value.revision !== 'string' ||
      typeof value.installedAt !== 'number' ||
      !Array.isArray(value.files)
    ) {
      return null;
    }

    const files = value.files.filter(
      (file): file is InstalledRecord['files'][number] =>
        !!file &&
        (file.role === 'model' || file.role === 'projector') &&
        typeof file.path === 'string' &&
        isSafeInstallPath(file.path) &&
        typeof file.bytes === 'number' &&
        typeof file.sha256 === 'string'
    );

    return { id: value.id, revision: value.revision, installedAt: value.installedAt, files };
  } catch {
    return null;
  }
}

export function isCurrentInstall(
  record: InstalledRecord | null,
  manifest: LocalModelManifest
): boolean {
  if (!record || record.id !== manifest.id || record.revision !== manifest.revision) {
    return false;
  }

  return manifest.files
    .filter((file) => !file.optional)
    .every((required) =>
      record.files.some(
        (file) =>
          file.role === required.role &&
          file.path === required.path &&
          file.bytes === required.bytes &&
          file.sha256 === required.sha256
      )
    );
}

export function installHasProjector(record: InstalledRecord | null): boolean {
  return !!record && record.files.some((file) => file.role === 'projector');
}

export function isUpdateAvailable(
  record: InstalledRecord | null,
  manifest: LocalModelManifest
): boolean {
  return (
    !!record &&
    record.id === manifest.id &&
    record.revision !== manifest.revision &&
    record.revision.length > 0 &&
    record.files.some((file) => file.role === 'model' && file.path.length > 0)
  );
}

export function installFolderName(manifest: Pick<LocalModelManifest, 'id' | 'revision'>): string {
  return `${manifest.id}@${manifest.revision}`;
}

export function staleInstallFolders(
  folders: readonly string[],
  manifest: LocalModelManifest,
  currentIsComplete: boolean
): string[] {
  if (!currentIsComplete) {
    return [];
  }

  const keep = installFolderName(manifest);

  return folders.filter((name) => name !== keep);
}

const STREAM_RESET_MESSAGE = /stream was reset/i;

export const NETWORK_MESSAGE =
  /network|timed out|timeout|offline|connection|unable to resolve|unknownhost|socket|ssl|internet|stream was reset/i;

export function classifyDownloadFailure(
  status: number | null | undefined,
  message: string | null | undefined
): LocalModelFailure {
  if (typeof status === 'number' && status >= 400) {
    return 'http';
  }

  const text = (message ?? '').toLowerCase();
  if (text.includes('enospc') || text.includes('no space') || text.includes('not enough space')) {
    return 'noSpace';
  }

  if (
    text.includes('writable') ||
    text.includes('readable') ||
    text.includes('eacces') ||
    text.includes('permission') ||
    text.includes('directory') ||
    text.includes('ioexception') ||
    text.includes('read-only')
  ) {
    return 'storage';
  }

  // OkHttp words a reset HTTP/2 stream "stream was reset: CANCEL"; no one cancelled anything.
  if (STREAM_RESET_MESSAGE.test(text)) {
    return 'network';
  }

  if (text.includes('cancel') || text.includes('abort')) {
    return 'interrupted';
  }

  if (NETWORK_MESSAGE.test(text)) {
    return 'network';
  }

  return 'interrupted';
}

export function canTryNextSource(message: string | null | undefined): boolean {
  const reason = classifyDownloadFailure(null, message);

  return reason !== 'noSpace' && reason !== 'storage';
}

export function modelSupportsLanguage(
  manifest: Pick<LocalModelManifest, 'languages'>,
  appLanguage: string | null | undefined
): boolean {
  const base = (appLanguage ?? '').toLowerCase().split(/[-_]/)[0];

  return base === '' ? true : manifest.languages.includes(base);
}
