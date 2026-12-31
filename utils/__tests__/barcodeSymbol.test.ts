import {
  BarcodeFormat,
  BinaryBitmap,
  DecodeHintType,
  HybridBinarizer,
  MultiFormatReader,
  RGBLuminanceSource,
} from '@zxing/library';

import { barcodeSymbol } from '@/utils/barcodeSymbol';

const MODULE_PIXELS = 3;
const HEIGHT = 60;

function scan(modules: string) {
  const quiet = '0'.repeat(11);
  const row = [...`${quiet}${modules}${quiet}`].flatMap((bit) =>
    Array<number>(MODULE_PIXELS).fill(bit === '1' ? 0 : 255)
  );
  const pixels = new Uint8ClampedArray(Array.from({ length: HEIGHT }, () => row).flat());
  const source = new RGBLuminanceSource(pixels, row.length, HEIGHT);
  const hints = new Map([
    [
      DecodeHintType.POSSIBLE_FORMATS,
      [BarcodeFormat.EAN_13, BarcodeFormat.EAN_8, BarcodeFormat.UPC_A],
    ],
  ]);
  const result = new MultiFormatReader().decode(
    new BinaryBitmap(new HybridBinarizer(source)),
    hints
  );

  return result.getText();
}

describe('barcodeSymbol', () => {
  it.each(['3017620425035', '5449000000996', '8710398527929', '96385074', '036000291452'])(
    'draws %s so a scanner reads it back',
    (code) => {
      const symbol = barcodeSymbol(code);

      expect(symbol).not.toBeNull();
      expect(scan(symbol!.modules)).toBe(code);
    }
  );

  it('drops the leading zero of a 14 digit code', () => {
    expect(barcodeSymbol('03017620425035')?.digits).toBe('3017620425035');
  });

  it.each([undefined, null, '', 'abc', '12345', '3017620425036', '96385075'])(
    'draws nothing for %s',
    (code) => {
      expect(barcodeSymbol(code)).toBeNull();
    }
  );
});
