import { BarcodeFormat, detectBarcodes as RNDetectBarcodes } from 'react-native-barcodes-detector';

import type { ImageCodes } from './photoRouting';

const PRODUCT_BARCODE_FORMATS = new Set<BarcodeFormat>([
  BarcodeFormat.EAN_13,
  BarcodeFormat.EAN_8,
  BarcodeFormat.UPC_A,
  BarcodeFormat.UPC_E,
]);

export async function detectImageCodes(imageUri: string): Promise<ImageCodes> {
  const barcodes = await RNDetectBarcodes(imageUri, [
    BarcodeFormat.EAN_13,
    BarcodeFormat.EAN_8,
    BarcodeFormat.UPC_A,
    BarcodeFormat.UPC_E,
    BarcodeFormat.QR_CODE,
  ]);

  const readable = barcodes.flatMap(({ format, rawValue }) =>
    rawValue?.trim() ? [{ format, rawValue }] : []
  );
  const productBarcode =
    readable.find(({ format }) => PRODUCT_BARCODE_FORMATS.has(format))?.rawValue ?? null;
  const qrTexts = readable
    .filter(({ format }) => format === BarcodeFormat.QR_CODE)
    .map(({ rawValue }) => rawValue);

  return { productBarcode, qrTexts };
}

export async function detectBarcodes(imageUri: string): Promise<string | null> {
  const barcodes = await RNDetectBarcodes(imageUri, [
    BarcodeFormat.EAN_13,
    BarcodeFormat.EAN_8,
    BarcodeFormat.UPC_A,
    BarcodeFormat.UPC_E,
  ]);

  return barcodes.length > 0 ? barcodes[0].rawValue : null;
}
