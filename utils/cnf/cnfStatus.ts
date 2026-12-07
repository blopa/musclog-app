import type { CnfFailure, CnfInstallRecord } from './cnfInstall';

export type CnfSourceStatus =
  'off' | 'checking' | 'notInstalled' | 'downloading' | 'failed' | 'loading' | 'ready';

export function cnfSourceStatus(input: {
  enabled: boolean;
  checked: boolean;
  installed: CnfInstallRecord | null;
  downloading: boolean;
  failure: CnfFailure | null;
  catalogueLoaded: boolean;
}): CnfSourceStatus {
  if (!input.enabled) {
    return 'off';
  }

  if (!input.checked) {
    return 'checking';
  }

  if (!input.installed) {
    if (input.downloading) {
      return 'downloading';
    }

    return input.failure ? 'failed' : 'notInstalled';
  }

  return input.catalogueLoaded ? 'ready' : 'loading';
}
