import Quagga from '@ericblade/quagga2';

import { detectBarcodes } from '../barcodeScanner.web';

jest.mock('@ericblade/quagga2', () => ({
  __esModule: true,
  default: { decodeSingle: jest.fn() },
}));
jest.mock('@/database/exportDb', () => ({}));
jest.mock('@/database/importDb', () => ({}));
jest.mock('@/database/preMigrationBackup', () => ({}));

const decodeSingle = Quagga.decodeSingle as jest.Mock;

beforeEach(() => decodeSingle.mockReset());

it('returns a barcode from a later decoding attempt', async () => {
  decodeSingle.mockResolvedValueOnce(null).mockResolvedValueOnce({ codeResult: { code: '123' } });

  await expect(detectBarcodes('image')).resolves.toBe('123');
  expect(decodeSingle).toHaveBeenCalledTimes(2);
});

it('propagates a decoding failure instead of leaving the scan pending', async () => {
  const error = new Error('decode failed');
  decodeSingle.mockRejectedValueOnce(error);

  await expect(detectBarcodes('image')).rejects.toBe(error);
});
