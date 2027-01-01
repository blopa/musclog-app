/**
 * OCR Service for Android
 * Reads with the downloaded PP-OCR reader (modules/ppocr) when it is installed, and with the
 * phone's own recognizer (rn-mlkit-ocr, Google ML Kit) otherwise.
 */

import { recognizeText as mlkitRecognizeText } from 'rn-mlkit-ocr';

import { ppOcrModule } from '@/modules/ppocr';
import { type ReaderEngine, readWithDownloadedReader } from '@/services/downloadedTextReader';
import { installedTextReader } from '@/services/localModels/installedTextReader';
import { handleError } from '@/utils/handleError';
import { hasUnnamedFigures, namesNutrient } from '@/utils/nutritionLabelText';
import { isTextReaderStillDownloading, TextReaderDownloadingError } from '@/utils/ocrErrors';

import type { OcrResult } from './OcrService';

let hasReportedChineseFailure = false;
let hasReportedReaderFailure = false;

const requireModule = () => {
  if (!ppOcrModule) {
    throw new Error('The PP-OCR module is not in this build');
  }

  return ppOcrModule;
};

const engine: ReaderEngine = {
  load: (options) => requireModule().load(options),
  detect: (path) => requireModule().detect(path),
  unload: async () => ppOcrModule?.unload(),
};

async function recognize(imageUri: string, script?: 'chinese') {
  try {
    return await mlkitRecognizeText(imageUri, script);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);

    throw isTextReaderStillDownloading(message) ? new TextReaderDownloadingError(message) : error;
  }
}

async function read(
  imageUri: string,
  script?: 'chinese'
): Promise<Omit<OcrResult, 'processingTimeMs'>> {
  const result = await recognize(imageUri, script);

  return {
    text: result.text,
    blocks: result.blocks.map((b) => ({
      text: b.text,
      frame: b.frame,
      lines: b.lines,
    })),
  };
}

async function readChinese(imageUri: string) {
  try {
    const result = await read(imageUri, 'chinese');

    return namesNutrient(result.text) ? result : undefined;
  } catch (error) {
    // Play services only fetches the Chinese recognizer once it is first asked for.
    if (!(error instanceof TextReaderDownloadingError) && !hasReportedChineseFailure) {
      hasReportedChineseFailure = true;
      handleError(error, 'ocr.chinese', { showSnackbar: false });
    }

    return undefined;
  }
}

async function tryDownloadedReader(
  imageUri: string,
  language?: string
): Promise<OcrResult | undefined> {
  try {
    const installed = await installedTextReader.get();
    if (!installed) {
      return undefined;
    }

    return await readWithDownloadedReader(engine, installed.modelPath, imageUri, language);
  } catch (error) {
    if (!hasReportedReaderFailure) {
      hasReportedReaderFailure = true;
      handleError(error, 'ocr.downloadedReader', { showSnackbar: false });
    }

    return undefined;
  }
}

export async function recognizeText(imageUri: string, language?: string): Promise<OcrResult> {
  const startTime = Date.now();
  const downloaded = await tryDownloadedReader(imageUri, language);
  if (downloaded) {
    return downloaded;
  }

  const latin = await read(imageUri);
  const chinese = hasUnnamedFigures(latin.text) ? await readChinese(imageUri) : undefined;

  return { ...(chinese ?? latin), processingTimeMs: Date.now() - startTime };
}
