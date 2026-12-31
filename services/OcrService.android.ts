/**
 * OCR Service for Android
 * Uses rn-mlkit-ocr (Google ML Kit) — compatible with RN 0.76+ / Expo 55.
 *
 * @gutenye/ocr-react-native is excluded from the Android native build because it
 * links ReactAndroid::reactnativejni which was removed in RN 0.76+.
 */

import { recognizeText as mlkitRecognizeText } from 'rn-mlkit-ocr';

import { restoreCyrillicOcr } from '@/utils/cyrillicLookalikes';

import type { OcrResult } from './OcrService';

export async function recognizeText(imageUri: string, _language?: string): Promise<OcrResult> {
  const startTime = Date.now();

  const result = await mlkitRecognizeText(imageUri);

  return restoreCyrillicOcr({
    text: result.text,
    blocks: result.blocks.map((b) => ({
      text: b.text,
      frame: b.frame,
      lines: b.lines,
    })),
    processingTimeMs: Date.now() - startTime,
  });
}
