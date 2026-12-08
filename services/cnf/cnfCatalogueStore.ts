import * as Crypto from 'expo-crypto';

import { CNF_DATASET, CnfDatasetError, parseCnfDataset } from '@/utils/cnf/cnfDataset';
import type { CnfFailure, CnfInstallRecord } from '@/utils/cnf/cnfInstall';
import type { CnfCatalogue } from '@/utils/cnf/cnfTypes';
import { handleError } from '@/utils/handleError';

import { cnfStorage } from './cnfStorage';
import type { CnfStorage } from './cnfStorageTypes';

export const CNF_DOWNLOAD_TIMEOUT_MS = 90_000;

export type CnfStoreState = {
  checked: boolean;
  installed: CnfInstallRecord | null;
  downloading: boolean;
  failure: CnfFailure | null;
};

type PinnedDataset = {
  version: string;
  url: string;
  sha256: string;
  bytes: number;
  foodCount: number;
};

type CnfStoreDependencies = {
  storage: CnfStorage;
  dataset: PinnedDataset;
  fetchText: (url: string, signal: AbortSignal) => Promise<string>;
  digest: (text: string) => Promise<string>;
  now: () => number;
};

class CnfDownloadError extends Error {
  constructor(readonly failure: CnfFailure) {
    super(`Canadian Nutrient File download failed: ${failure}`);
    this.name = 'CnfDownloadError';
  }
}

export async function fetchDatasetText(url: string, signal: AbortSignal): Promise<string> {
  const response = await fetch(url, { signal, headers: { Accept: 'application/json' } });
  if (!response.ok) {
    throw new CnfDownloadError('network');
  }

  return response.text();
}

export async function sha256Hex(text: string): Promise<string> {
  return Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, text);
}

function failureOf(error: unknown): CnfFailure {
  if (error instanceof CnfDownloadError) {
    return error.failure;
  }

  if (error instanceof CnfDatasetError) {
    return 'format';
  }

  return 'storage';
}

export function createCnfCatalogueStore(deps: CnfStoreDependencies) {
  let state: CnfStoreState = { checked: false, installed: null, downloading: false, failure: null };
  let catalogue: CnfCatalogue | null = null;
  let loading: Promise<CnfCatalogue | null> | null = null;
  let running: Promise<boolean> | null = null;
  let controller: AbortController | null = null;
  let leases = 0;
  const listeners = new Set<() => void>();

  const setState = (patch: Partial<CnfStoreState>) => {
    state = { ...state, ...patch };
    listeners.forEach((listener) => listener());
  };

  async function refresh(): Promise<void> {
    try {
      setState({ checked: true, installed: await deps.storage.readRecord() });
    } catch (error) {
      handleError(error, 'cnf.refresh', { showSnackbar: false });
      setState({ checked: true, installed: null });
    }
  }

  async function readCatalogue(): Promise<CnfCatalogue | null> {
    const stored = await deps.storage.readInstalled();
    if (!stored) {
      if (state.installed) {
        setState({ installed: null });
      }

      return null;
    }

    try {
      return parseCnfDataset(stored.text);
    } catch (error) {
      handleError(error, 'cnf.load', { showSnackbar: false });
      await deps.storage.remove().catch(() => undefined);
      setState({ installed: null, failure: 'format' });
      return null;
    }
  }

  function load(): Promise<CnfCatalogue | null> {
    if (catalogue) {
      return Promise.resolve(catalogue);
    }

    loading ??= readCatalogue()
      .then((loaded) => {
        catalogue = loaded;
        return loaded;
      })
      .finally(() => {
        loading = null;
      });

    return loading;
  }

  async function install(): Promise<boolean> {
    const abort = new AbortController();
    controller = abort;
    const timer = setTimeout(() => abort.abort(), CNF_DOWNLOAD_TIMEOUT_MS);
    setState({ downloading: true, failure: null });

    try {
      const text = await deps.fetchText(deps.dataset.url, abort.signal).catch((error: unknown) => {
        throw error instanceof CnfDownloadError ? error : new CnfDownloadError('network');
      });
      if ((await deps.digest(text)) !== deps.dataset.sha256) {
        throw new CnfDownloadError('integrity');
      }

      const parsed = parseCnfDataset(text);
      if (parsed.foods.length !== deps.dataset.foodCount) {
        throw new CnfDownloadError('integrity');
      }

      const record: CnfInstallRecord = {
        version: deps.dataset.version,
        file: `cnf-${deps.dataset.version}.json`,
        sha256: deps.dataset.sha256,
        bytes: deps.dataset.bytes,
        foodCount: parsed.foods.length,
        installedAt: deps.now(),
      };
      await deps.storage.writeInstalled(record, text);

      catalogue = parsed;
      setState({ installed: record, downloading: false, failure: null });
      return true;
    } catch (error) {
      if (abort.signal.aborted && controller !== abort) {
        setState({ downloading: false });
        return false;
      }

      const failure = abort.signal.aborted ? 'network' : failureOf(error);
      if (failure !== 'network') {
        handleError(error, 'cnf.install', { showSnackbar: false });
      }

      setState({ downloading: false, failure });
      return false;
    } finally {
      clearTimeout(timer);
      if (controller === abort) {
        controller = null;
      }
    }
  }

  function download(): Promise<boolean> {
    running ??= install().finally(() => {
      running = null;
    });

    return running;
  }

  function cancel(): void {
    const active = controller;
    controller = null;
    active?.abort();
  }

  async function remove(): Promise<void> {
    cancel();
    catalogue = null;
    try {
      await deps.storage.remove();
    } catch (error) {
      handleError(error, 'cnf.remove', { showSnackbar: false });
    }

    setState({ installed: null, failure: null, downloading: false });
  }

  function release(): void {
    catalogue = null;
  }

  function retain(): () => void {
    leases += 1;
    let returned = false;
    return () => {
      if (returned) {
        return;
      }

      returned = true;
      leases -= 1;
      if (leases === 0) {
        release();
      }
    };
  }

  return {
    getState: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    refresh,
    load,
    download,
    cancel,
    remove,
    release,
    retain,
  };
}

export const cnfCatalogueStore = createCnfCatalogueStore({
  storage: cnfStorage,
  dataset: CNF_DATASET,
  fetchText: fetchDatasetText,
  digest: sha256Hex,
  now: Date.now,
});
