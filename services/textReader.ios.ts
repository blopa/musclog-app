import { localTextReaderStore } from '@/services/localModels/modelStore';
import { isModelInstalled } from '@/utils/localModels/install';

export const isTextReaderDownloadable = true;

export const isTextReaderRequired = true;

const hasDownloadedReader = (): boolean => isModelInstalled(localTextReaderStore.getSnapshot());

export const textReader = {
  getSnapshot: hasDownloadedReader,
  hasDownloadedReader,
  subscribe: localTextReaderStore.subscribe,
  refresh: (): Promise<void> => localTextReaderStore.refresh(),
};
