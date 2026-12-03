import { Buffer } from 'buffer';

import type { VectorIndex } from '@/utils/coachContext/nearestVector';

export const VECTOR_FILE_FORMAT = 'musclog-vectors';

const QUANTIZATION = 127;

export type VectorIndexFile = {
  format: typeof VECTOR_FILE_FORMAT;
  version: 1;
  encoderSha256: string;
  dim: number;
  ids: string[];
  data: string;
};

export function parseVectorIndex(file: unknown, encoderSha256: string): VectorIndex | null {
  if (typeof file !== 'object' || file === null) {
    return null;
  }

  const { format, version, encoderSha256: trainedOn, dim, ids, data } = file as VectorIndexFile;
  if (
    format !== VECTOR_FILE_FORMAT ||
    version !== 1 ||
    trainedOn !== encoderSha256 ||
    !Number.isInteger(dim) ||
    dim <= 0 ||
    !Array.isArray(ids) ||
    typeof data !== 'string'
  ) {
    return null;
  }

  const bytes = Buffer.from(data, 'base64');
  if (bytes.length !== ids.length * dim) {
    return null;
  }

  const floats = new Float32Array(bytes.length);
  for (let i = 0; i < bytes.length; i += 1) {
    floats[i] = ((bytes[i] << 24) >> 24) / QUANTIZATION;
  }

  return { dim, ids, data: floats };
}
