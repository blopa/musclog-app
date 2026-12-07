import { type CnfInstallRecord, parseCnfInstallRecord } from '@/utils/cnf/cnfInstall';

import type { CnfInstalledDataset, CnfStorage } from './cnfStorageTypes';

const DATABASE_NAME = 'musclog_cnf';
const STORE_NAME = 'dataset';
const KEY = 'installed';

function openDatabase(): Promise<IDBDatabase> {
  if (typeof indexedDB === 'undefined') {
    return Promise.reject(new Error('IndexedDB is not available'));
  }

  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE_NAME)) {
        request.result.createObjectStore(STORE_NAME);
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Failed to open the CNF store'));
    request.onblocked = () => reject(new Error('The CNF store is blocked by another tab'));
  });
}

async function inStore<T>(
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => IDBRequest<T>
): Promise<T> {
  const database = await openDatabase();
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, mode);
      const request = run(transaction.objectStore(STORE_NAME));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onerror = () => reject(transaction.error ?? new Error('CNF store failed'));
      transaction.onabort = () => reject(transaction.error ?? new Error('CNF store aborted'));
    });
  } finally {
    database.close();
  }
}

async function readStored(): Promise<CnfInstalledDataset | null> {
  const stored = (await inStore('readonly', (store) => store.get(KEY))) as
    { record?: unknown; text?: unknown } | undefined;
  const record = parseCnfInstallRecord(stored?.record);
  return record && typeof stored?.text === 'string' ? { record, text: stored.text } : null;
}

export const cnfStorage: CnfStorage = {
  async readRecord(): Promise<CnfInstallRecord | null> {
    try {
      return (await readStored())?.record ?? null;
    } catch {
      return null;
    }
  },

  async readInstalled() {
    try {
      return await readStored();
    } catch {
      return null;
    }
  },

  async writeInstalled(record, text) {
    await inStore('readwrite', (store) => store.put({ record, text }, KEY));
  },

  async remove() {
    await inStore('readwrite', (store) => store.delete(KEY));
  },
};
