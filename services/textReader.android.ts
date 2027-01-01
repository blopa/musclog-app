import * as FileSystem from 'expo-file-system/legacy';
import { recognizeText } from 'rn-mlkit-ocr';

import { createListeners } from '@/utils/createListeners';
import { handleError } from '@/utils/handleError';
import { isTextReaderStillDownloading } from '@/utils/ocrErrors';

const BLANK_PNG =
  'iVBORw0KGgoAAAANSUhEUgAAAEAAAABACAAAAACPAi4CAAAAKUlEQVR42u3MQREAAAwCIPuX1hD77SAA6VEEAoFAIBAIBAKBQCAQfA8Gpwvw4qrwDDIAAAAASUVORK5CYII=';

export const isTextReaderDownloadable = false;

const { subscribe, notify } = createListeners();
let isReady = false;
let probing: Promise<void> | null = null;
let hasReportedFailure = false;

// ML Kit answers even for a blank picture once Play services has its recognizer, and asking for
// it the first time makes Play services fetch it.
async function probe(): Promise<void> {
  try {
    const uri = `${FileSystem.cacheDirectory}text-reader-probe.png`;
    await FileSystem.writeAsStringAsync(uri, BLANK_PNG, { encoding: 'base64' });
    await recognizeText(uri);
    isReady = true;
    notify();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (!isTextReaderStillDownloading(message) && !hasReportedFailure) {
      hasReportedFailure = true;
      handleError(error, 'textReader.probe', { showSnackbar: false });
    }
  }
}

export const textReader = {
  getSnapshot: (): boolean => isReady,
  subscribe,
  refresh: (): Promise<void> => {
    if (isReady) {
      return Promise.resolve();
    }

    probing ??= probe().finally(() => {
      probing = null;
    });

    return probing;
  },
};
