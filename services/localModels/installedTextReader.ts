import { TEXT_READER_IDS } from '@/constants/localModels';
import type { InstalledLocalModel } from '@/services/localModels/modelFolders';
import { type LocalModelSnapshot, localTextReaderStores } from '@/services/localModels/modelStore';
import { isModelInstalled } from '@/utils/localModels/install';

const stores = () => TEXT_READER_IDS.map((id) => localTextReaderStores[id]);

type Scan = { snapshots: LocalModelSnapshot[]; found: Promise<InstalledLocalModel | null> };

let lastScan: Scan | null = null;

async function findInstalled(): Promise<InstalledLocalModel | null> {
  return (
    (await localTextReaderStores.large.getInstalled()) ?? localTextReaderStores.small.getInstalled()
  );
}

function get(): Promise<InstalledLocalModel | null> {
  const snapshots = stores().map((store) => store.getSnapshot());
  if (!lastScan?.snapshots.every((snapshot, index) => snapshot === snapshots[index])) {
    const found = findInstalled().catch((error) => {
      lastScan = null;
      throw error;
    });
    lastScan = { snapshots, found };
  }

  return lastScan.found;
}

export const installedTextReader = {
  get,
  isInstalled: (): boolean => stores().some((store) => isModelInstalled(store.getSnapshot())),
  subscribe: (listener: () => void): (() => void) => {
    const stops = stores().map((store) => store.subscribe(listener));

    return () => stops.forEach((stop) => stop());
  },
  refresh: async (): Promise<void> => {
    await Promise.all(stores().map((store) => store.refresh()));
  },
};
