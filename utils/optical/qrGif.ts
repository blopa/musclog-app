import { OPTICAL_FRAME_CACHE_MULTIPLIER } from './bench';
import { openOpticalStream } from './openStream';
import { type OpticalPresetId, QR_QUIET_ZONE_MODULES } from './presets';
import { encodeQrAlphanumericFixed } from './qrEncode';
import { type QrRaster, rasterizeQr } from './qrRaster';
import { OpticalReceiver } from './receiverSession';

const MODULE_PIXELS = 8;

const WHITE_PIXEL = 0xffffffff;

const MIN_CODE_SIZE = 2;
const ALPHABET_SIZE = 1 << MIN_CODE_SIZE;
const CLEAR_CODE = ALPHABET_SIZE;
const END_CODE = CLEAR_CODE + 1;
const MAX_CODE_SIZE = 12;
const MAX_CODES = 1 << MAX_CODE_SIZE;
const MAX_SUB_BLOCK = 255;

const littleEndian = (value: number) => [value & 0xff, value >> 8];

const ascii = (text: string) => Array.from(text, (character) => character.charCodeAt(0));

function paintColorIndices(raster: QrRaster, scale: number, out: Uint8Array) {
  const width = raster.size * scale;
  for (let y = 0; y < raster.size; y++) {
    const start = y * scale * width;
    for (let x = 0; x < raster.size; x++) {
      const index = raster.pixels[y * raster.size + x] === WHITE_PIXEL ? 0 : 1;
      out.fill(index, start + x * scale, start + (x + 1) * scale);
    }

    for (let copy = 1; copy < scale; copy++) {
      out.copyWithin(start + copy * width, start, start + width);
    }
  }
}

function compressColorIndices(indices: Uint8Array): number[] {
  const table = new Uint16Array(MAX_CODES * ALPHABET_SIZE);
  const bytes: number[] = [];
  let bitBuffer = 0;
  let bitCount = 0;
  let codeSize = MIN_CODE_SIZE + 1;
  let nextCode = END_CODE + 1;

  const emit = (code: number) => {
    bitBuffer |= code << bitCount;
    bitCount += codeSize;
    while (bitCount >= 8) {
      bytes.push(bitBuffer & 0xff);
      bitBuffer >>>= 8;
      bitCount -= 8;
    }
  };

  const growCodeSize = () => {
    if (nextCode >= 1 << codeSize && codeSize < MAX_CODE_SIZE) {
      codeSize++;
    }
  };

  emit(CLEAR_CODE);
  let prefix = indices[0];
  for (let position = 1; position < indices.length; position++) {
    const index = indices[position];
    const slot = prefix * ALPHABET_SIZE + index;
    if (table[slot]) {
      prefix = table[slot];
      continue;
    }

    emit(prefix);
    if (nextCode === MAX_CODES) {
      emit(CLEAR_CODE);
      table.fill(0);
      codeSize = MIN_CODE_SIZE + 1;
      nextCode = END_CODE + 1;
    } else {
      growCodeSize();
      table[slot] = nextCode++;
    }

    prefix = index;
  }

  emit(prefix);
  growCodeSize();
  emit(END_CODE);
  if (bitCount > 0) {
    bytes.push(bitBuffer & 0xff);
  }

  return bytes;
}

function frameBlock(raster: QrRaster, indices: Uint8Array, scale: number, delay: number) {
  paintColorIndices(raster, scale, indices);

  const data = compressColorIndices(indices);
  const side = littleEndian(raster.size * scale);
  const block = [
    ...[0x21, 0xf9, 0x04, 0x04, ...littleEndian(delay), 0x00, 0x00],
    ...[0x2c, 0, 0, 0, 0, ...side, ...side, 0x00],
    MIN_CODE_SIZE,
  ];

  for (let start = 0; start < data.length; start += MAX_SUB_BLOCK) {
    const chunk = data.slice(start, start + MAX_SUB_BLOCK);
    block.push(chunk.length, ...chunk);
  }

  block.push(0x00);

  return Uint8Array.from(block);
}

export function encodeQrGif(
  rasters: readonly QrRaster[],
  { delayCentiseconds, moduleScale }: { delayCentiseconds: number; moduleScale: number }
): Uint8Array<ArrayBuffer> {
  const side = rasters[0].size * moduleScale;
  const indices = new Uint8Array(side * side);
  const parts = [
    Uint8Array.from([
      ...ascii('GIF89a'),
      ...littleEndian(side),
      ...littleEndian(side),
      ...[0x80, 0x00, 0x00],
      ...[0xff, 0xff, 0xff, 0x00, 0x00, 0x00],
      ...[0x21, 0xff, 0x0b, ...ascii('NETSCAPE2.0'), 0x03, 0x01, 0x00, 0x00, 0x00],
    ]),
    ...rasters.map((raster) => frameBlock(raster, indices, moduleScale, delayCentiseconds)),
    Uint8Array.from([0x3b]),
  ];

  const gif = new Uint8Array(parts.reduce((length, part) => length + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    gif.set(part, offset);
    offset += part.length;
  }

  return gif;
}

const yieldToEventLoop = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

export async function buildOpticalGif(
  container: Uint8Array,
  presetId: OpticalPresetId
): Promise<Uint8Array<ArrayBuffer>> {
  const { preset, stream } = openOpticalStream(container, presetId);
  const receiver = new OpticalReceiver();
  const minimumFrames = Math.ceil(stream.k * OPTICAL_FRAME_CACHE_MULTIPLIER);
  const rasters: QrRaster[] = [];

  while (rasters.length < minimumFrames || !receiver.isComplete) {
    const text = stream.next();
    receiver.accept(text, 0);
    const matrix = encodeQrAlphanumericFixed(text, preset.qrVersion, 'L');
    rasters.push(rasterizeQr(matrix.moduleCount, matrix.modules, QR_QUIET_ZONE_MODULES));
    await yieldToEventLoop();
  }

  return encodeQrGif(rasters, {
    delayCentiseconds: Math.round(100 / preset.defaultFps),
    moduleScale: MODULE_PIXELS,
  });
}
