import { BarcodeFormat, detectBarcodes as RNDetectBarcodes } from 'react-native-barcodes-detector';

export async function detectBarcodes(imageUri: string): Promise<string | null> {
  const barcodes = await RNDetectBarcodes(imageUri, [
    BarcodeFormat.EAN_13,
    BarcodeFormat.EAN_8,
    BarcodeFormat.UPC_A,
    BarcodeFormat.UPC_E,
  ]);

  return barcodes.length > 0 ? barcodes[0].rawValue : null;
}
