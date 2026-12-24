import BarcodeScanning, { BarcodeFormat } from '@react-native-ml-kit/barcode-scanning';

import { detectImageCodes } from '../barcodeScanner.ios';

jest.mock('@react-native-ml-kit/barcode-scanning', () => ({
  __esModule: true,
  default: { scan: jest.fn() },
  BarcodeFormat: {
    EAN_13: 1,
    EAN_8: 2,
    UPC_A: 3,
    UPC_E: 4,
    QR_CODE: 5,
  },
}));

const scan = BarcodeScanning.scan as jest.Mock;

beforeEach(() => scan.mockReset());

it('returns the first product barcode and every non-blank QR text', async () => {
  scan.mockResolvedValueOnce([
    { format: BarcodeFormat.QR_CODE, value: 'first qr' },
    { format: BarcodeFormat.EAN_13, value: ' ' },
    { format: BarcodeFormat.UPC_E, value: '01234565' },
    { format: BarcodeFormat.QR_CODE, value: '   ' },
    { format: BarcodeFormat.QR_CODE, value: 'second qr' },
  ]);

  await expect(detectImageCodes('file:///photo.jpg')).resolves.toEqual({
    productBarcode: '01234565',
    qrTexts: ['first qr', 'second qr'],
  });
});

it('returns no product barcode for a QR-only image', async () => {
  scan.mockResolvedValueOnce([{ format: BarcodeFormat.QR_CODE, value: 'only qr' }]);

  await expect(detectImageCodes('file:///photo.jpg')).resolves.toEqual({
    productBarcode: null,
    qrTexts: ['only qr'],
  });
});

it('ignores a non-product, non-QR format', async () => {
  scan.mockResolvedValueOnce([{ format: 99, value: 'other' }]);

  await expect(detectImageCodes('file:///photo.jpg')).resolves.toEqual({
    productBarcode: null,
    qrTexts: [],
  });
});
