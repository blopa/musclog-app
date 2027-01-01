import { type OcrResult, recognizeText } from '@/services/OcrService';
import { restoreCyrillicOcr } from '@/utils/cyrillicLookalikes';

export async function recognizeLabelText(imageUri: string, language: string): Promise<OcrResult> {
  return restoreCyrillicOcr(await recognizeText(imageUri, language));
}
