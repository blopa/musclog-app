import type { LocalModelFile, LocalModelManifest } from '@/constants/localModels';
import type { LocalModelSelection } from '@/utils/localModels/install';

export type PickedModelFile = { uri: string; name: string; size: number };

export type ImportMatchFailure =
  'noModelFile' | 'missingFile' | 'unknownFile' | 'duplicate' | 'wrongSize';

export type MatchedModelFile = { picked: PickedModelFile; file: LocalModelFile };

export type ImportMatch =
  | { ok: true; selection: LocalModelSelection; matched: MatchedModelFile[] }
  | { ok: false; reason: ImportMatchFailure };

export function fileBasename(path: string): string {
  const slash = path.lastIndexOf('/');
  return slash === -1 ? path : path.slice(slash + 1);
}

function resolveFile(
  picked: PickedModelFile,
  files: readonly LocalModelFile[]
): LocalModelFile | undefined {
  return (
    files.find((file) => fileBasename(file.path) === picked.name) ??
    files.find((file) => file.bytes === picked.size)
  );
}

export function matchPickedFiles(
  manifest: LocalModelManifest,
  picked: readonly PickedModelFile[]
): ImportMatch {
  const resolved = picked.map((item) => ({ item, file: resolveFile(item, manifest.files) }));
  const byFile = new Map<LocalModelFile, PickedModelFile>();
  for (const { item, file } of resolved) {
    if (!file) {
      return { ok: false, reason: 'unknownFile' };
    }

    byFile.set(file, item);
  }

  if (byFile.size !== picked.length) {
    return { ok: false, reason: 'duplicate' };
  }

  const matched = manifest.files.flatMap((file) => {
    const item = byFile.get(file);
    return item ? [{ picked: item, file }] : [];
  });

  if (!matched.some(({ file }) => file.role === 'model')) {
    return { ok: false, reason: 'noModelFile' };
  }

  if (manifest.files.some((file) => !file.optional && !byFile.has(file))) {
    return { ok: false, reason: 'missingFile' };
  }

  if (matched.some(({ picked: item, file }) => item.size > 0 && item.size !== file.bytes)) {
    return { ok: false, reason: 'wrongSize' };
  }

  return {
    ok: true,
    selection: { withProjector: matched.some(({ file }) => file.role === 'projector') },
    matched,
  };
}
