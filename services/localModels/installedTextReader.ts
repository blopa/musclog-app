import { TEXT_READER_IDS } from '@/constants/localModels';
import type { InstalledLocalModel } from '@/services/localModels/modelFolders';
import { localTextReaderStores } from '@/services/localModels/modelStore';
import { isModelInstalled } from '@/utils/localModels/install';

const stores = () => TEXT_READER_IDS.map((id) => localTextReaderStores[id]);

export const installedTextReader = {
  get: async (): Promise<InstalledLocalModel | null> =>
    (await localTextReaderStores.large.getInstalled()) ??
    localTextReaderStores.small.getInstalled(),
  isInstalled: (): boolean => stores().some((store) => isModelInstalled(store.getSnapshot())),
  subscribe: (listener: () => void): (() => void) => {
    const stops = stores().map((store) => store.subscribe(listener));

    return () => stops.forEach((stop) => stop());
  },
  refresh: async (): Promise<void> => {
    await Promise.all(stores().map((store) => store.refresh()));
  },
};
