import { type ImageLimits, MIN_IMAGE_QUALITY } from '@/utils/aiImagePlan';

export const HOSTED_REQUEST_BODY_CAP_BYTES = 512 * 1024;

export const HOSTED_BODY_OVERHEAD_BYTES = 42 * 1024;

export const HOSTED_CUSTOM_PROMPT_ALLOWANCE_BYTES = 8 * 1024;

export const DEFAULT_HOSTED_IMAGE = { maxPx: 1024, maxBytes: 300 * 1024, quality: 0.7 } as const;

const MAX_QUALITY = 0.95;
const MIN_PX = 256;
const MAX_PX = 4096;

export function hostedDecodedBytesLimit(
  bodyCapBytes: number = HOSTED_REQUEST_BODY_CAP_BYTES,
  count: number = 1
): number {
  const images = Math.max(1, Math.floor(count) || 1);

  return Math.floor(((bodyCapBytes - HOSTED_BODY_OVERHEAD_BYTES) * 3) / 4 / images);
}

export const DEFAULT_HOSTED_MAX_IMAGES = 1;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function finiteOr(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

export function effectiveImageLimits(
  config: ImageLimits | null,
  options?: { count?: number; bodyMaxBytes?: number | null }
): ImageLimits {
  const source = config ?? DEFAULT_HOSTED_IMAGE;

  return {
    maxPx: Math.round(clamp(finiteOr(source.maxPx, DEFAULT_HOSTED_IMAGE.maxPx), MIN_PX, MAX_PX)),
    maxBytes: Math.min(
      finiteOr(source.maxBytes, DEFAULT_HOSTED_IMAGE.maxBytes),
      hostedDecodedBytesLimit(
        options?.bodyMaxBytes ?? HOSTED_REQUEST_BODY_CAP_BYTES,
        options?.count
      )
    ),
    quality: clamp(
      finiteOr(source.quality, DEFAULT_HOSTED_IMAGE.quality),
      MIN_IMAGE_QUALITY,
      MAX_QUALITY
    ),
  };
}
