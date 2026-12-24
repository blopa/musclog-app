import { BarcodeFormat, detectBarcodes as RNDetectBarcodes } from 'react-native-barcodes-detector';

import { type ImageCodes, toImageCodes } from './imageCodes';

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

  return toImageCodes(
    barcodes.map(({ format, rawValue }) => ({
      value: rawValue,
      isProduct: PRODUCT_BARCODE_FORMATS.has(format),
      isQr: format === BarcodeFormat.QR_CODE,
    }))
  );
}

export async function detectBarcodes(imageUri: string): Promise<string | null> {
  return (await detectImageCodes(imageUri)).productBarcode;
}
