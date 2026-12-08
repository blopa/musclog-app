export type CnfInstallRecord = {
  version: string;
  file: string;
  sha256: string;
  bytes: number;
  foodCount: number;
  installedAt: number;
};

export function parseCnfInstallRecord(raw: unknown): CnfInstallRecord | null {
  if (typeof raw !== 'object' || raw === null) {
    return null;
  }

  const record = raw as Record<string, unknown>;
  const { version, file, sha256, bytes, foodCount, installedAt } = record;
  if (
    typeof version !== 'string' ||
    typeof file !== 'string' ||
    !/^[A-Za-z0-9._-]+\.json$/.test(file) ||
    typeof sha256 !== 'string' ||
    typeof bytes !== 'number' ||
    typeof foodCount !== 'number' ||
    typeof installedAt !== 'number'
  ) {
    return null;
  }

  return { version, file, sha256, bytes, foodCount, installedAt };
}

export function isCnfUpdateAvailable(
  installed: CnfInstallRecord | null,
  pinned: { version: string }
): boolean {
  return installed !== null && installed.version !== pinned.version;
}

export type CnfFailure = 'network' | 'integrity' | 'format' | 'storage';
