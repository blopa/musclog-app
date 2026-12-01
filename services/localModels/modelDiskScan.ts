import type { LocalModelManifest } from '@/constants/localModels';
import {
  installFolderName,
  installHasProjector,
  type LocalModelInstallState,
  type LocalModelSelection,
  NOT_INSTALLED,
  totalDownloadBytes,
} from '@/utils/localModels/install';

import { partialBytes, type SavedDownloadRecord } from './modelDownload';
import { listFolders, modelsUri, removeQuietly, scanModels } from './modelFolders';
import { pruneStaleInstalls, type UnloadRuntime } from './modelInstall';

export type DiskState = {
  state: LocalModelInstallState;
  updateAvailable: boolean;
  projectorInstalled: boolean;
  selection?: LocalModelSelection;
};

export async function inspectDisk(options: {
  root: string;
  manifest: LocalModelManifest;
  selection: LocalModelSelection;
  saved: SavedDownloadRecord;
  unload: UnloadRuntime;
}): Promise<DiskState> {
  const { root, manifest, saved: record, unload } = options;
  const modelsDir = modelsUri(root);
  const { folders, current, older, olderFolder, incomplete, validOlderFolders } = await scanModels(
    modelsDir,
    manifest
  );

  for (const name of incomplete) {
    await removeQuietly(`${modelsDir}/${name}`);
  }

  await removeQuietly(`${root}/.import`);

  const partialRoot = `${root}/.partial`;
  const currentFolderName = installFolderName(manifest);
  for (const name of await listFolders(partialRoot)) {
    if (name !== currentFolderName) {
      await removeQuietly(`${partialRoot}/${name}`);
    }
  }

  if (current) {
    const remaining = folders.filter((name) => !incomplete.includes(name));
    await pruneStaleInstalls(modelsDir, remaining, manifest, unload);
    const withProjector = installHasProjector(current);

    return {
      state: { kind: 'ready', revision: current.revision, withProjector },
      updateAvailable: false,
      projectorInstalled: withProjector,
    };
  }

  for (const name of validOlderFolders) {
    if (name !== olderFolder) {
      await removeQuietly(`${modelsDir}/${name}`);
    }
  }

  const saved = await record.read();
  const selection = saved?.selection ?? options.selection;
  const received = await partialBytes(root, manifest, selection);
  const olderProjector = installHasProjector(older);
  if (received > 0) {
    return {
      selection,
      state: saved
        ? {
            kind: 'paused',
            receivedBytes: received,
            totalBytes: totalDownloadBytes(manifest, selection),
          }
        : { kind: 'failed', reason: 'interrupted' },
      updateAvailable: older !== null,
      projectorInstalled: olderProjector,
    };
  }

  if (older) {
    return {
      state: { kind: 'ready', revision: older.revision, withProjector: olderProjector },
      updateAvailable: true,
      projectorInstalled: olderProjector,
    };
  }

  return { state: NOT_INSTALLED, updateAvailable: false, projectorInstalled: false };
}
