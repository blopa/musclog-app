import type { ImageCodes } from './photoRouting';

export async function detectImageCodes(_imageUri: string): Promise<ImageCodes> {
  return { productBarcode: null, qrTexts: [] };
}

export async function detectBarcodes(_imageUri: string): Promise<string | null> {
  return null;
}
