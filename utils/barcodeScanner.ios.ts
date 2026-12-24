import BarcodeScanning, { BarcodeFormat } from '@react-native-ml-kit/barcode-scanning';

import { type ImageCodes, toImageCodes } from './imageCodes';

const SUPPORTED_PRODUCT_BARCODE_FORMATS = new Set<BarcodeFormat>([
  BarcodeFormat.EAN_13,
  BarcodeFormat.EAN_8,
  BarcodeFormat.UPC_A,
  BarcodeFormat.UPC_E,
]);

export async function detectImageCodes(imageUri: string): Promise<ImageCodes> {
  const barcodes = await BarcodeScanning.scan(imageUri);

  return toImageCodes(
    barcodes.map((barcode) => ({
      value: barcode.value,
      isProduct: SUPPORTED_PRODUCT_BARCODE_FORMATS.has(barcode.format),
      isQr: barcode.format === BarcodeFormat.QR_CODE,
    }))
  );
}

export async function detectBarcodes(imageUri: string): Promise<string | null> {
  return (await detectImageCodes(imageUri)).productBarcode;
}
