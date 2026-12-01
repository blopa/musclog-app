import type { LocalModelFile, LocalModelManifest } from '@/constants/localModels';
import type { LocalModelSelection } from '@/utils/localModels/install';

export type PickedModelFile = { uri: string; name: string; size: number };

export type ImportMatchFailure = 'noModelFile' | 'unknownFile' | 'duplicate';

export type ImportMatch =
  | {
      ok: true;
      selection: LocalModelSelection;
      matched: { picked: PickedModelFile; file: LocalModelFile }[];
    }
  | { ok: false; reason: ImportMatchFailure };

function basename(path: string): string {
  const slash = path.lastIndexOf('/');
  return slash === -1 ? path : path.slice(slash + 1);
}

function resolveFile(
  picked: PickedModelFile,
  files: readonly LocalModelFile[]
): LocalModelFile | undefined {
  return (
    files.find((file) => basename(file.path) === picked.name) ??
    files.find((file) => file.bytes === picked.size)
  );
}

export function matchPickedFiles(
  manifest: LocalModelManifest,
  picked: readonly PickedModelFile[]
): ImportMatch {
  const resolved = picked.map((item) => ({
    picked: item,
    file: resolveFile(item, manifest.files),
  }));

  if (resolved.some((entry) => entry.file === undefined)) {
    return { ok: false, reason: 'unknownFile' };
  }

  const files = resolved.map((entry) => entry.file as LocalModelFile);
  if (new Set(files).size !== files.length) {
    return { ok: false, reason: 'duplicate' };
  }

  const matched = manifest.files.flatMap((file) => {
    const entry = resolved.find((candidate) => candidate.file === file);
    return entry ? [{ picked: entry.picked, file }] : [];
  });

  if (!matched.some(({ file }) => file.role === 'model')) {
    return { ok: false, reason: 'noModelFile' };
  }

  return {
    ok: true,
    selection: { withProjector: matched.some(({ file }) => file.role === 'projector') },
    matched,
  };
}
