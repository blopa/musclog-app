import BarcodeScanning, {
  type Barcode,
  BarcodeFormat,
} from '@react-native-ml-kit/barcode-scanning';

import type { ImageCodes } from './photoRouting';

const SUPPORTED_PRODUCT_BARCODE_FORMATS = new Set<BarcodeFormat>([
  BarcodeFormat.EAN_13,
  BarcodeFormat.EAN_8,
  BarcodeFormat.UPC_A,
  BarcodeFormat.UPC_E,
]);

function getFirstSupportedBarcodeValue(barcodes: Barcode[]): string | null {
  const matchedBarcode = barcodes.find(
    (barcode) =>
      SUPPORTED_PRODUCT_BARCODE_FORMATS.has(barcode.format) && barcode.value.trim().length > 0
  );

  return matchedBarcode?.value ?? null;
}

export async function detectImageCodes(imageUri: string): Promise<ImageCodes> {
  const barcodes = await BarcodeScanning.scan(imageUri);

  const productBarcode =
    barcodes.find(
      (barcode) =>
        SUPPORTED_PRODUCT_BARCODE_FORMATS.has(barcode.format) && barcode.value.trim().length > 0
    )?.value ?? null;
  const qrTexts = barcodes
    .filter(
      (barcode) => barcode.format === BarcodeFormat.QR_CODE && barcode.value.trim().length > 0
    )
    .map((barcode) => barcode.value);

  return { productBarcode, qrTexts };
}

export async function detectBarcodes(imageUri: string): Promise<string | null> {
  const barcodes = await BarcodeScanning.scan(imageUri);

  return getFirstSupportedBarcodeValue(barcodes);
}
