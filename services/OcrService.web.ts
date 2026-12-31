import { createWorker } from 'tesseract.js';

import { restoreCyrillicOcr } from '@/utils/cyrillicLookalikes';
import { mapAppLanguageToOcrLanguage } from '@/utils/ocr';

import { type OcrResult } from './OcrService';

export async function recognizeText(imageUri: string, language?: string): Promise<OcrResult> {
  const startTime = Date.now();
  const worker = await createWorker(mapAppLanguageToOcrLanguage(language));

  try {
    const {
      data: { text },
    } = await worker.recognize(imageUri);
    return restoreCyrillicOcr({
      text: text.trim(),
      blocks: [],
      processingTimeMs: Date.now() - startTime,
    });
  } finally {
    await worker.terminate();
  }
}
