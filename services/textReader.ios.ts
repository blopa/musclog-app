import { localTextReaderStore } from '@/services/localModels/modelStore';

export const isTextReaderDownloadable = true;

export const textReader = {
  getSnapshot: (): boolean => {
    const { state, updateAvailable } = localTextReaderStore.getSnapshot();

    return state.kind === 'ready' || updateAvailable;
  },
  subscribe: localTextReaderStore.subscribe,
  refresh: (): Promise<void> => localTextReaderStore.refresh(),
};
