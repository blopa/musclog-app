import { readFileSync } from 'node:fs';

import sharp from 'sharp';

import { buildOpticalGif, encodeQrGif } from '@/utils/optical/qrGif';
import { type QrRaster } from '@/utils/optical/qrRaster';
import { OpticalReceiver } from '@/utils/optical/receiverSession';
import {
  decodeQrFromRgba,
  loadOpticalWasmReader,
  resetOpticalWasmReader,
  type RgbaFrame,
} from '@/utils/optical/webQrDecode';

const WHITE = 0xffffffff;
const BLACK = 0xff000000;

function lcg(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state >>> 8;
  };
}

function randomRaster(size: number, seed: number): QrRaster {
  const next = lcg(seed);
  const pixels = new Uint32Array(size * size);
  for (let index = 0; index < pixels.length; index++) {
    pixels[index] = (next() & 1) === 0 ? WHITE : BLACK;
  }
  return { pixels, size };
}

function upscaledRgba(raster: QrRaster, scale: number): Buffer {
  const side = raster.size * scale;
  const out = Buffer.alloc(side * side * 4);
  for (let y = 0; y < side; y++) {
    for (let x = 0; x < side; x++) {
      const source = raster.pixels[Math.floor(y / scale) * raster.size + Math.floor(x / scale)];
      const offset = (y * side + x) * 4;
      const value = source === WHITE ? 0xff : 0x00;
      out[offset] = value;
      out[offset + 1] = value;
      out[offset + 2] = value;
      out[offset + 3] = 0xff;
    }
  }
  return out;
}

async function decodeAllFrames(gif: Uint8Array) {
  const metadata = await sharp(Buffer.from(gif), { animated: true }).metadata();
  const pageHeight = metadata.pageHeight ?? 0;
  const pages = metadata.pages ?? 1;
  const raw = await sharp(Buffer.from(gif), { animated: true }).ensureAlpha().raw().toBuffer();
  const frameBytes = metadata.width * pageHeight * 4;
  const frames: Buffer[] = [];
  for (let page = 0; page < pages; page++) {
    frames.push(raw.subarray(page * frameBytes, (page + 1) * frameBytes));
  }
  return {
    delay: metadata.delay,
    frames,
    height: pageHeight,
    loop: metadata.loop,
    pages,
    width: metadata.width,
  };
}

beforeAll(async () => {
  resetOpticalWasmReader();
  const binary = readFileSync(require.resolve('zxing-wasm/reader/zxing_reader.wasm'));
  await loadOpticalWasmReader({
    wasmBinary: binary.buffer.slice(binary.byteOffset, binary.byteOffset + binary.byteLength),
  });
});

describe('encodeQrGif', () => {
  it('round trips small rasters at the requested scale and delay', async () => {
    const rasters = [randomRaster(7, 1), randomRaster(7, 2), randomRaster(7, 3)];
    const gif = encodeQrGif(rasters, { delayCentiseconds: 7, moduleScale: 3 });
    const decoded = await decodeAllFrames(gif);

    expect(decoded.width).toBe(7 * 3);
    expect(decoded.height).toBe(7 * 3);
    expect(decoded.pages).toBe(rasters.length);
    expect(decoded.loop).toBe(0);
    expect(decoded.delay).toEqual(rasters.map(() => 70));

    rasters.forEach((raster, index) => {
      const expected = upscaledRgba(raster, 3);
      const frame = decoded.frames[index].subarray(0, expected.length);
      expect(Buffer.compare(frame, expected) === 0).toBe(true);
    });
  });

  it('keeps every pixel of a large raster when the LZW table resets', async () => {
    const rasters = [randomRaster(300, 11), randomRaster(300, 12)];
    const gif = encodeQrGif(rasters, { delayCentiseconds: 4, moduleScale: 1 });
    const decoded = await decodeAllFrames(gif);

    expect(decoded.pages).toBe(2);
    rasters.forEach((raster, index) => {
      const expected = upscaledRgba(raster, 1);
      expect(Buffer.compare(decoded.frames[index], expected) === 0).toBe(true);
    });
  });

  it('rejects empty rasters, invalid moduleScale, and mismatched raster sizes', () => {
    expect(() => encodeQrGif([], { delayCentiseconds: 5, moduleScale: 1 })).toThrow();
    expect(() =>
      encodeQrGif([randomRaster(7, 1)], { delayCentiseconds: 5, moduleScale: 0 })
    ).toThrow();
    expect(() =>
      encodeQrGif([randomRaster(7, 1)], { delayCentiseconds: 5, moduleScale: 1.5 })
    ).toThrow();
    expect(() =>
      encodeQrGif([randomRaster(7, 1), randomRaster(9, 2)], {
        delayCentiseconds: 5,
        moduleScale: 1,
      })
    ).toThrow();
  });
});

describe('buildOpticalGif', () => {
  const readAllFrames = async (gif: Uint8Array) => {
    const { frames, width, height } = await decodeAllFrames(gif);
    const texts: string[] = [];
    for (const data of frames) {
      const frame: RgbaFrame = { data: new Uint8ClampedArray(data), height, width };
      const text = await decodeQrFromRgba(frame);
      if (text !== null) {
        texts.push(text);
      }
    }
    return texts;
  };

  const feed = (texts: string[]) => {
    const receiver = new OpticalReceiver();
    for (const text of texts) {
      receiver.accept(text, 0);
      if (receiver.isComplete) {
        break;
      }
    }
    return receiver;
  };

  it('produces a GIF whose frames the receiver turns back into the container', async () => {
    const next = lcg(99);
    const container = Uint8Array.from({ length: 3000 }, () => next() & 0xff);
    const gif = await buildOpticalGif(container, 'tiny');
    const { pages } = await decodeAllFrames(gif);
    const texts = await readAllFrames(gif);
    const receiver = feed(texts);

    expect(texts).toHaveLength(pages);
    expect(receiver.isComplete).toBe(true);
    expect(Buffer.compare(Buffer.from(receiver.takeContainer()!), Buffer.from(container))).toBe(0);
  }, 120000);

  it('still yields enough frames for a single-block container', async () => {
    const next = lcg(7);
    const container = Uint8Array.from({ length: 50 }, () => next() & 0xff);
    const gif = await buildOpticalGif(container, 'tiny');
    const { pages } = await decodeAllFrames(gif);
    const texts = await readAllFrames(gif);
    const receiver = feed(texts);

    expect(pages).toBeGreaterThanOrEqual(3);
    expect(receiver.isComplete).toBe(true);
    expect(Buffer.compare(Buffer.from(receiver.takeContainer()!), Buffer.from(container))).toBe(0);
  }, 120000);

  it('aborts when AbortSignal is triggered', async () => {
    const container = Uint8Array.from({ length: 50 }, () => 1);
    const preAborted = new AbortController();
    preAborted.abort();

    await expect(
      buildOpticalGif(container, 'tiny', { signal: preAborted.signal })
    ).rejects.toMatchObject({ name: 'AbortError' });

    const midFlight = new AbortController();
    const promise = buildOpticalGif(container, 'tiny', { signal: midFlight.signal });
    midFlight.abort();
    await expect(promise).rejects.toMatchObject({ name: 'AbortError' });
  });

  it('throws when frame generation exceeds maxFrames', async () => {
    const container = Uint8Array.from({ length: 50 }, () => 2);
    await expect(buildOpticalGif(container, 'tiny', { maxFrames: 2 })).rejects.toThrow(/maxFrames/);
  });
});
