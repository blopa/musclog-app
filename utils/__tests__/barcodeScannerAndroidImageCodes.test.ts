import { BarcodeFormat, detectBarcodes } from 'react-native-barcodes-detector';

import { detectImageCodes } from '../barcodeScanner.android';

jest.mock('react-native-barcodes-detector', () => ({
  BarcodeFormat: {
    EAN_13: 1,
    EAN_8: 2,
    UPC_A: 3,
    UPC_E: 4,
    QR_CODE: 5,
  },
  detectBarcodes: jest.fn(),
}));

const detect = detectBarcodes as jest.Mock;

beforeEach(() => detect.mockReset());

it('requests product and QR formats from the native detector', async () => {
  detect.mockResolvedValueOnce([]);

  await detectImageCodes('file:///photo.jpg');

  expect(detect).toHaveBeenCalledWith('file:///photo.jpg', [
    BarcodeFormat.EAN_13,
    BarcodeFormat.EAN_8,
    BarcodeFormat.UPC_A,
    BarcodeFormat.UPC_E,
    BarcodeFormat.QR_CODE,
  ]);
});

it('returns the first product barcode and every non-blank QR text', async () => {
  detect.mockResolvedValueOnce([
    { format: BarcodeFormat.QR_CODE, rawValue: 'first qr' },
    { format: BarcodeFormat.EAN_13, rawValue: '  ' },
    { format: BarcodeFormat.UPC_A, rawValue: '012345678905' },
    { format: BarcodeFormat.EAN_8, rawValue: '96385074' },
    { format: BarcodeFormat.QR_CODE, rawValue: '' },
    { format: BarcodeFormat.QR_CODE, rawValue: 'second qr' },
  ]);

  await expect(detectImageCodes('file:///photo.jpg')).resolves.toEqual({
    productBarcode: '012345678905',
    qrTexts: ['first qr', 'second qr'],
  });
});

it('returns no product barcode when only QR codes are present', async () => {
  detect.mockResolvedValueOnce([{ format: BarcodeFormat.QR_CODE, rawValue: 'only qr' }]);

  await expect(detectImageCodes('file:///photo.jpg')).resolves.toEqual({
    productBarcode: null,
    qrTexts: ['only qr'],
  });
});

it('returns nothing when the image holds no codes', async () => {
  detect.mockResolvedValueOnce([]);

  await expect(detectImageCodes('file:///photo.jpg')).resolves.toEqual({
    productBarcode: null,
    qrTexts: [],
  });
});
