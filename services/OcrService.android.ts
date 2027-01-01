/**
 * OCR Service for Android
 * Uses rn-mlkit-ocr (Google ML Kit) — compatible with RN 0.76+ / Expo 55.
 *
 * @gutenye/ocr-react-native is excluded from the Android native build because it
 * links ReactAndroid::reactnativejni which was removed in RN 0.76+.
 */

import { recognizeText as mlkitRecognizeText } from 'rn-mlkit-ocr';

import { handleError } from '@/utils/handleError';
import { hasUnnamedFigures, namesNutrient } from '@/utils/nutritionLabelText';
import { TextReaderDownloadingError } from '@/utils/ocrErrors';

import type { OcrResult } from './OcrService';

// ML Kit's wording while Google Play services is still fetching the recognizer.
const STILL_DOWNLOADING = /optional module/i;

let hasReportedChineseFailure = false;

async function recognize(imageUri: string, script?: 'chinese') {
  try {
    return await mlkitRecognizeText(imageUri, script);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);

    throw STILL_DOWNLOADING.test(message) ? new TextReaderDownloadingError(message) : error;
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

export async function recognizeText(imageUri: string, _language?: string): Promise<OcrResult> {
  const startTime = Date.now();
  const latin = await read(imageUri);
  const chinese = hasUnnamedFigures(latin.text) ? await readChinese(imageUri) : undefined;

  return { ...(chinese ?? latin), processingTimeMs: Date.now() - startTime };
}
