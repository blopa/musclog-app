import { isQrCodeType, toImageCodes } from '@/utils/imageCodes';

describe('isQrCodeType', () => {
  it.each(['qr', 'qr_code'])('treats %s as a QR code', (type) => {
    expect(isQrCodeType(type)).toBe(true);
  });

  it.each(['ean-13', 'upc-a', 'code-128', ''])('does not treat %s as a QR code', (type) => {
    expect(isQrCodeType(type)).toBe(false);
  });
});

describe('toImageCodes', () => {
  it('returns no codes for an empty list', () => {
    expect(toImageCodes([])).toEqual({ productBarcode: null, qrTexts: [] });
  });

  it('takes the first product code as the barcode', () => {
    expect(
      toImageCodes([
        { value: '111', isProduct: true, isQr: false },
        { value: '222', isProduct: true, isQr: false },
      ])
    ).toEqual({ productBarcode: '111', qrTexts: [] });
  });

  it('collects every QR code in order', () => {
    expect(
      toImageCodes([
        { value: 'first', isProduct: false, isQr: true },
        { value: '333', isProduct: true, isQr: false },
        { value: 'second', isProduct: false, isQr: true },
      ])
    ).toEqual({ productBarcode: '333', qrTexts: ['first', 'second'] });
  });

  it('ignores codes whose value is empty after trimming', () => {
    expect(
      toImageCodes([
        { value: '   ', isProduct: true, isQr: false },
        { value: '', isProduct: false, isQr: true },
        { value: null, isProduct: true, isQr: false },
        { value: undefined, isProduct: false, isQr: true },
        { value: '444', isProduct: true, isQr: false },
      ])
    ).toEqual({ productBarcode: '444', qrTexts: [] });
  });

  it('keeps QR values untrimmed', () => {
    expect(toImageCodes([{ value: '  padded  ', isProduct: false, isQr: true }])).toEqual({
      productBarcode: null,
      qrTexts: ['  padded  '],
    });
  });

  it('reports no barcode when only QR codes are present', () => {
    expect(
      toImageCodes([{ value: 'text', isProduct: false, isQr: true }]).productBarcode
    ).toBeNull();
  });
});
