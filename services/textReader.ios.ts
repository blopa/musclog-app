import { installedTextReader } from '@/services/localModels/installedTextReader';

export const isTextReaderDownloadable = true;

export const isTextReaderRequired = true;

export const textReader = {
  getSnapshot: installedTextReader.isInstalled,
  hasDownloadedReader: installedTextReader.isInstalled,
  subscribe: installedTextReader.subscribe,
  refresh: installedTextReader.refresh,
};
