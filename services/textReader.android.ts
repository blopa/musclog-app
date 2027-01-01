import * as FileSystem from 'expo-file-system/legacy';
import { recognizeText } from 'rn-mlkit-ocr';

import { localTextReaderStore } from '@/services/localModels/modelStore';
import { createListeners } from '@/utils/createListeners';
import { handleError } from '@/utils/handleError';
import { isModelInstalled } from '@/utils/localModels/install';
import { isTextReaderStillDownloading } from '@/utils/ocrErrors';

const BLANK_PNG =
  'iVBORw0KGgoAAAANSUhEUgAAAEAAAABACAAAAACPAi4CAAAAKUlEQVR42u3MQREAAAwCIPuX1hD77SAA6VEEAoFAIBAIBAKBQCAQfA8Gpwvw4qrwDDIAAAAASUVORK5CYII=';

export const isTextReaderDownloadable = true;

export const isTextReaderRequired = false;

const { subscribe, notify } = createListeners();
let isBuiltInReady = false;
let probing: Promise<void> | null = null;
let hasReportedFailure = false;

// ML Kit answers even for a blank picture once Play services has its recognizer, and asking for
// it the first time makes Play services fetch it.
async function probe(): Promise<void> {
  try {
    const uri = `${FileSystem.cacheDirectory}text-reader-probe.png`;
    await FileSystem.writeAsStringAsync(uri, BLANK_PNG, { encoding: 'base64' });
    await recognizeText(uri);
    isBuiltInReady = true;
    notify();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (!isTextReaderStillDownloading(message) && !hasReportedFailure) {
      hasReportedFailure = true;
      handleError(error, 'textReader.probe', { showSnackbar: false });
    }
  }
}

const hasDownloadedReader = (): boolean => isModelInstalled(localTextReaderStore.getSnapshot());

function probeBuiltInReader(): Promise<void> {
  if (isBuiltInReady) {
    return Promise.resolve();
  }

  probing ??= probe().finally(() => {
    probing = null;
  });

  return probing;
}

export const textReader = {
  getSnapshot: (): boolean => isBuiltInReady || hasDownloadedReader(),
  hasDownloadedReader,
  subscribe: (listener: () => void): (() => void) => {
    const stopBuiltIn = subscribe(listener);
    const stopDownloaded = localTextReaderStore.subscribe(listener);

    return () => {
      stopBuiltIn();
      stopDownloaded();
    };
  },
  refresh: async (): Promise<void> => {
    await Promise.all([probeBuiltInReader(), localTextReaderStore.refresh()]);
  },
};
