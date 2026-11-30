/**
 * Optical transfer — QR decoding in a browser.
 *
 * On native, MLKit does this behind vision-camera's code scanner. On web nothing equivalent is
 * handed to us, so this file owns what decodes a frame. The DOM half — camera, video element,
 * frame pump — lives in `components/optical/OpticalScannerCamera.web.tsx`.
 *
 * TWO PATHS, IN THIS ORDER:
 *
 *  1. The browser's own `BarcodeDetector` (Chrome/Edge on Android, ChromeOS and macOS). It reads
 *     the `<video>` element directly — no pixel copy into JS at all — and decodes off the main
 *     thread, so where it exists nothing else comes close.
 *  2. `zxing-wasm` (zxing-cpp compiled to WebAssembly), fed an `ImageData` we grab off a canvas.
 *
 * WHY NOT `@zxing/library`, WHICH IS ALREADY A DIRECT DEPENDENCY: it is the old Java detector
 * ported to JS, and it is not good enough for this. Measured on simulated camera frames built from
 * our own presets (area-sampled, blurred, noisy, off-centre — the harness is in
 * `utils/__tests__/opticalWebQrDecode.test.ts`), it read 5 of 18 at 10–280 ms each, failing even at
 * 10 px/module, while zxing-cpp read 18 of 18 at 2–12 ms — including `max` at 2.6 px/module. A
 * decoder that misses most frames does not produce a slow transfer, it produces a progress bar
 * that never moves, because the fountain only advances on frames that decode. The JS reader stays
 * in the tree for `qrEncode.ts` (which uses its ENCODER internals, a different question entirely).
 *
 * WHY THE WASM IS SELF-HOSTED: `zxing-wasm` fetches its binary from a CDN by default. This feature
 * promises "no internet, no account, nothing leaves the room", so `scripts/sync-web-wasm.js` copies
 * the binary into `public/` at install time and we point the loader at our own origin. There is
 * deliberately NO CDN fallback: silently going online would be worse than the error the receive
 * screen shows.
 */

import { prepareZXingModule, readBarcodes } from 'zxing-wasm/reader';

export interface RgbaFrame {
  data: Uint8Array | Uint8ClampedArray;
  width: number;
  height: number;
}

/**
 * Where the reader binary lives on our own origin. `EXPO_BASE_URL` is how the rest of the web app
 * builds absolute asset paths (see `app/+html.tsx`), and it matters here because the app is served
 * under a base path in some deployments.
 */
export const OPTICAL_WASM_URL = `${(process.env.EXPO_BASE_URL ?? '').replace(/\/+$/, '')}/zxing_reader.wasm`;

export type OpticalWasmOverrides = Record<string, unknown>;

let readerPromise: null | Promise<unknown> = null;

export function loadOpticalWasmReader(
  overrides: OpticalWasmOverrides = { locateFile: () => OPTICAL_WASM_URL }
): Promise<unknown> {
  readerPromise ??= prepareZXingModule({ fireImmediately: true, overrides });

  return readerPromise;
}

export function resetOpticalWasmReader(): void {
  readerPromise = null;
}

export async function decodeQrFromRgba(frame: RgbaFrame): Promise<null | string> {
  if (frame.width <= 0 || frame.height <= 0) {
    return null;
  }

  await loadOpticalWasmReader();
  const results = await readBarcodes(
    {
      colorSpace: 'srgb',
      data: new Uint8ClampedArray(
        frame.data.buffer as ArrayBuffer,
        frame.data.byteOffset,
        frame.data.byteLength
      ),
      height: frame.height,
      width: frame.width,
    },
    {
      formats: ['QRCode'],
      maxNumberOfSymbols: 1,
      tryHarder: false,
    }
  );

  return results[0]?.text ?? null;
}

interface BarcodeDetectorLike {
  detect: (source: CanvasImageSource) => Promise<{ rawValue: string }[]>;
}

interface BarcodeDetectorConstructor {
  new (options?: { formats?: string[] }): BarcodeDetectorLike;
  getSupportedFormats?: () => Promise<string[]>;
}

/**
 * Whether this browser ships a usable `BarcodeDetector`.
 *
 * Presence of the constructor does not imply QR support (the spec lets an implementation support
 * any subset), so callers confirm with `getSupportedFormats()` before committing — this predicate
 * only answers "is it worth asking".
 */
export function supportsNativeBarcodeDetector(scope: unknown = globalThis): boolean {
  return typeof (scope as { BarcodeDetector?: unknown })?.BarcodeDetector === 'function';
}

export interface OpticalWebQrDecoder {
  kind: 'native' | 'wasm';
  decode: (video: CanvasImageSource, readFrame: () => null | RgbaFrame) => Promise<null | string>;
}

export async function createOpticalWebQrDecoder(
  scope: unknown = globalThis
): Promise<OpticalWebQrDecoder> {
  const wasmDecoder: OpticalWebQrDecoder = {
    decode: async (_video, readFrame) => {
      const frame = readFrame();
      return frame ? decodeQrFromRgba(frame) : null;
    },
    kind: 'wasm',
  };

  if (!supportsNativeBarcodeDetector(scope)) {
    return wasmDecoder;
  }

  const Detector = (scope as { BarcodeDetector: BarcodeDetectorConstructor }).BarcodeDetector;

  try {
    const formats = (await Detector.getSupportedFormats?.()) ?? [];
    if (!formats.includes('qr_code')) {
      return wasmDecoder;
    }

    const detector = new Detector({ formats: ['qr_code'] });
    return {
      decode: async (video) => {
        const codes = await detector.detect(video);
        return codes[0]?.rawValue ?? null;
      },
      kind: 'native',
    };
  } catch {
    // A browser that advertises the constructor but throws while being probed (older Chrome behind
    // a disabled flag, a polyfill that failed to initialise) is not one to hand frames to.
    return wasmDecoder;
  }
}
