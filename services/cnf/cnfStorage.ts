import * as FileSystem from 'expo-file-system/legacy';

import { excludeFromBackup } from '@/services/localModels/modelFolders';
import { parseCnfInstallRecord } from '@/utils/cnf/cnfInstall';

import type { CnfStorage } from './cnfStorageTypes';

const RECORD_FILE = 'installed.json';
const PARTIAL_SUFFIX = '.partial';

function folderUri(): string {
  const root = FileSystem.documentDirectory;
  if (!root) {
    throw new Error('No document directory is available');
  }

  return `${root}cnf/`;
}

async function moveReplacing(from: string, to: string): Promise<void> {
  await FileSystem.deleteAsync(to, { idempotent: true });
  await FileSystem.moveAsync({ from, to });
}

async function readRecord() {
  try {
    return parseCnfInstallRecord(
      JSON.parse(await FileSystem.readAsStringAsync(`${folderUri()}${RECORD_FILE}`))
    );
  } catch {
    return null;
  }
}

export const cnfStorage: CnfStorage = {
  readRecord,

  async readInstalled() {
    const record = await readRecord();
    if (!record) {
      return null;
    }

    try {
      return { record, text: await FileSystem.readAsStringAsync(`${folderUri()}${record.file}`) };
    } catch {
      return null;
    }
  },

  async writeInstalled(record, text) {
    const folder = folderUri();
    await FileSystem.makeDirectoryAsync(folder, { intermediates: true });
    await excludeFromBackup(folder.replace(/\/$/, ''));

    const dataPartial = `${folder}${record.file}${PARTIAL_SUFFIX}`;
    await FileSystem.writeAsStringAsync(dataPartial, text);
    await moveReplacing(dataPartial, `${folder}${record.file}`);

    const recordPartial = `${folder}${RECORD_FILE}${PARTIAL_SUFFIX}`;
    await FileSystem.writeAsStringAsync(recordPartial, JSON.stringify(record));
    await moveReplacing(recordPartial, `${folder}${RECORD_FILE}`);

    const names = await FileSystem.readDirectoryAsync(folder);
    await Promise.all(
      names
        .filter((name) => name !== RECORD_FILE && name !== record.file)
        .map((name) => FileSystem.deleteAsync(`${folder}${name}`, { idempotent: true }))
    );
  },

  async remove() {
    await FileSystem.deleteAsync(folderUri(), { idempotent: true });
  },
};
