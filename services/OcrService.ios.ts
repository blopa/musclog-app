import Ocr from '@gutenye/ocr-react-native';

import { type ReaderEngine, readWithDownloadedReader } from '@/services/downloadedTextReader';
import { installedTextReader } from '@/services/localModels/installedTextReader';
import { TextReaderMissingError } from '@/utils/ocrErrors';

import type { OcrResult } from './OcrService';

type Reader = Awaited<ReturnType<typeof Ocr.create>>;

let reader: Reader | null = null;

const engine: ReaderEngine = {
  load: async (options) => {
    // The library's types name these keys differently from what its native code requires.
    reader = await Ocr.create(options as unknown as Parameters<typeof Ocr.create>[0]);
  },
  detect: async (path) => {
    if (!reader) {
      throw new Error('The text reader is not loaded');
    }

    return reader.detect(path);
  },
  unload: async () => {
    reader = null;
  },
};

export async function recognizeText(imageUri: string, language?: string): Promise<OcrResult> {
  const installed = await installedTextReader.get();
  if (!installed) {
    throw new TextReaderMissingError();
  }

  return readWithDownloadedReader(engine, installed.modelPath, imageUri, language);
}
