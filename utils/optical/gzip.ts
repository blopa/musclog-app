import { Gunzip, Gzip } from 'fflate';

const SLICE_BYTES = 256 * 1024;

const yieldToUi = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

export class OpticalInflateTooLargeError extends Error {
  constructor(readonly limit: number) {
    super(`Decompressed payload exceeds ${limit} bytes`);
    this.name = 'OpticalInflateTooLargeError';
  }
}

function concat(chunks: Uint8Array[], total: number): Uint8Array {
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.length;
  }

  return out;
}

export interface GzipOptions {
  level?: 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
  onProgress?: (fraction: number) => void;
}

export async function gzipChunked(bytes: Uint8Array, options: GzipOptions = {}) {
  const { level = 6, onProgress } = options;
  const chunks: Uint8Array[] = [];
  let total = 0;
  let failure: unknown = null;

  const gzip = new Gzip({ level }, (chunk) => {
    chunks.push(chunk);
    total += chunk.length;
  });

  for (let offset = 0; offset < bytes.length; offset += SLICE_BYTES) {
    const end = Math.min(offset + SLICE_BYTES, bytes.length);
    const isFinal = end === bytes.length;
    try {
      gzip.push(bytes.subarray(offset, end), isFinal);
    } catch (error) {
      failure = error;
      break;
    }

    onProgress?.(end / bytes.length);
    await yieldToUi();
  }

  if (bytes.length === 0) {
    gzip.push(new Uint8Array(0), true);
  }

  if (failure) {
    throw failure;
  }

  return concat(chunks, total);
}

export interface GunzipOptions {
  onProgress?: (bytesOut: number) => void;
}

export async function gunzipChunked(
  bytes: Uint8Array,
  maxBytes: number,
  options: GunzipOptions = {}
): Promise<Uint8Array> {
  const { onProgress } = options;
  const chunks: Uint8Array[] = [];
  let total = 0;
  let overflow = false;

  const gunzip = new Gunzip((chunk) => {
    if (overflow) {
      return;
    }

    total += chunk.length;
    if (total > maxBytes) {
      overflow = true;
      return;
    }

    chunks.push(chunk);
  });

  for (let offset = 0; offset < bytes.length; offset += SLICE_BYTES) {
    const end = Math.min(offset + SLICE_BYTES, bytes.length);
    gunzip.push(bytes.subarray(offset, end), end === bytes.length);
    if (overflow) {
      throw new OpticalInflateTooLargeError(maxBytes);
    }

    onProgress?.(total);
    await yieldToUi();
  }

  return concat(chunks, total);
}
