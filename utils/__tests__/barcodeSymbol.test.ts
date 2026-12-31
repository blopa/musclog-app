import { readFileSync } from 'node:fs';
import { prepareZXingModule, readBarcodes } from 'zxing-wasm/reader';

import { barcodeSymbol } from '@/utils/barcodeSymbol';

const MODULE_PIXELS = 3;
const HEIGHT = 60;

beforeAll(async () => {
  const binary = readFileSync(require.resolve('zxing-wasm/reader/zxing_reader.wasm'));
  await prepareZXingModule({
    fireImmediately: true,
    overrides: {
      wasmBinary: binary.buffer.slice(
        binary.byteOffset,
        binary.byteOffset + binary.byteLength
      ) as ArrayBuffer,
    },
  });
});

async function scan(code: string) {
  const quiet = '0'.repeat(11);
  const row = [...`${quiet}${barcodeSymbol(code)!.modules}${quiet}`].flatMap((bit) =>
    Array<number>(MODULE_PIXELS).fill(bit === '1' ? 0 : 255)
  );
  const data = new Uint8ClampedArray(row.flatMap((value) => [value, value, value, 255]));
  const image = new Uint8ClampedArray(data.length * HEIGHT);
  for (let line = 0; line < HEIGHT; line++) {
    image.set(data, line * data.length);
  }

  const [result] = await readBarcodes(
    { colorSpace: 'srgb', data: image, height: HEIGHT, width: row.length },
    { formats: ['EAN13', 'EAN8', 'UPCA', 'UPCE'] }
  );

  return `${result?.format} ${result?.text}`;
}

function withCheckDigit(body: string) {
  const sum = [...body]
    .reverse()
    .reduce((total, digit, index) => total + Number(digit) * (index % 2 === 0 ? 3 : 1), 0);

  return `${body}${(10 - (sum % 10)) % 10}`;
}

function sampleDigits(seed: number, length: number) {
  return String((seed * 2654435761) % 10 ** length).padStart(length, '0');
}

function upcaBody(six: string) {
  const [a, b, c, d, e, last] = six;

  if (last <= '2') {
    return `0${a}${b}${last}0000${c}${d}${e}`;
  }

  if (last === '3') {
    return `0${a}${b}${c}00000${d}${e}`;
  }

  if (last === '4') {
    return `0${a}${b}${c}${d}00000${e}`;
  }

  return `0${a}${b}${c}${d}${e}0000${last}`;
}

describe('barcodeSymbol', () => {
  it.each([
    ['3017620425035', 'EAN13 3017620425035'],
    ['5449000000996', 'EAN13 5449000000996'],
    ['8710398527929', 'EAN13 8710398527929'],
    ['036000291452', 'EAN13 0036000291452'],
    ['96385074', 'EAN8 96385074'],
    ['05049103', 'EAN8 05049103'],
    ['04252614', 'UPCE 0042100005264'],
    ['01234565', 'UPCE 0012345000065'],
  ])('draws %s so a scanner reads it back', async (code, read) => {
    await expect(scan(code)).resolves.toBe(read);
  });

  it.each([
    [
      'EAN13',
      'every EAN-13 leading digit',
      (seed: number) => `${seed % 10}${sampleDigits(seed, 11)}`,
    ],
    ['EAN13', 'UPC-A', (seed: number) => sampleDigits(seed, 11)],
    ['EAN8', 'EAN-8', (seed: number) => `9${sampleDigits(seed, 6)}`],
  ])('reads back many %s codes: %s', async (format, _name, body) => {
    const codes = Array.from({ length: 200 }, (_, seed) => withCheckDigit(body(seed + 1)));
    const length = format === 'EAN13' ? 13 : 8;

    await expect(Promise.all(codes.map(scan))).resolves.toEqual(
      codes.map((code) => `${format} ${code.padStart(length, '0')}`)
    );
  });

  it('reads back UPC-E codes of every check digit and zero-suppression form', async () => {
    const codes = Array.from({ length: 400 }, (_, seed) => {
      const six = `${sampleDigits(seed + 1, 5)}${seed % 10}`;
      const upca = withCheckDigit(upcaBody(six));

      return { upca, upce: `0${six}${upca.slice(-1)}` };
    });

    expect(new Set(codes.map(({ upce }) => upce.slice(-1))).size).toBe(10);
    await expect(Promise.all(codes.map(({ upce }) => scan(upce)))).resolves.toEqual(
      codes.map(({ upca }) => `UPCE 0${upca}`)
    );
  });

  it('drops the leading zero of a 14 digit code', () => {
    expect(barcodeSymbol('03017620425035')?.digits).toBe('3017620425035');
  });

  it.each([undefined, null, '', 'abc', '12345', '3017620425036', '96385075', '04252615'])(
    'draws nothing for %s',
    (code) => {
      expect(barcodeSymbol(code)).toBeNull();
    }
  );
});
