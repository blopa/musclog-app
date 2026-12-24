import type { ImageCodes } from './photoRouting';

export async function detectImageCodes(_imageUri: string): Promise<ImageCodes> {
  return { productBarcode: null, qrTexts: [] };
}

export async function detectBarcodes(imageUri: string): Promise<string | null> {
  console.warn(
    '[barcodeScanner.ts] detectBarcodes is not implemented for Web in this file. ' +
      'For web implementations, use the detectBarcodes function from file.web.ts which uses Quagga2.'
  );

  return null;
}
