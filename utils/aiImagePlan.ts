export type ImageLimits = { maxPx: number; maxBytes: number; quality: number };

export type ImageDimensions = { width: number; height: number; bytes: number };

export type ResizePlan = { targetWidth: number; targetHeight: number; needsWork: boolean };

export const MIN_IMAGE_QUALITY = 0.3;
const QUALITY_STEP = 0.1;

export function base64DecodedBytes(base64: string): number {
  let padding = 0;

  if (base64.endsWith('==')) {
    padding = 2;
  } else if (base64.endsWith('=')) {
    padding = 1;
  }

  return Math.max(0, Math.floor((base64.length * 3) / 4) - padding);
}

export function planResize(input: ImageDimensions, limits: ImageLimits): ResizePlan {
  const width = Math.max(1, Math.round(input.width));
  const height = Math.max(1, Math.round(input.height));
  const longest = Math.max(width, height);
  const scale = Math.min(1, limits.maxPx / longest);

  return {
    targetWidth: Math.max(1, Math.round(width * scale)),
    targetHeight: Math.max(1, Math.round(height * scale)),
    needsWork: longest > limits.maxPx || input.bytes > limits.maxBytes,
  };
}

export function nextQuality(quality: number): number | null {
  if (quality <= MIN_IMAGE_QUALITY) {
    return null;
  }

  const stepped = Math.round((quality - QUALITY_STEP) * 10) / 10;

  return Math.max(MIN_IMAGE_QUALITY, stepped);
}

export type AiImageTier = 'low' | 'medium' | 'high' | 'max';

export const AI_IMAGE_TIER_ORDER: readonly AiImageTier[] = ['low', 'medium', 'high', 'max'];

export const DEFAULT_AI_IMAGE_TIER: AiImageTier = 'medium';

export const AI_IMAGE_TIERS: Record<AiImageTier, { maxPx: number; quality: number }> = {
  low: { maxPx: 512, quality: 0.7 },
  medium: { maxPx: 768, quality: 0.75 },
  high: { maxPx: 1024, quality: 0.8 },
  max: { maxPx: 1568, quality: 0.85 },
};

export const OWN_KEY_IMAGE_CEILING: ImageLimits = {
  maxPx: 4096,
  maxBytes: 4 * 1024 * 1024,
  quality: 0.95,
};

export const ON_DEVICE_IMAGE_CEILING: ImageLimits = {
  maxPx: 768,
  maxBytes: 4 * 1024 * 1024,
  quality: 0.85,
};

export function parseAiImageTier(raw: string | null | undefined): AiImageTier {
  return AI_IMAGE_TIER_ORDER.find((tier) => tier === raw) ?? DEFAULT_AI_IMAGE_TIER;
}

export function limitsForTier(tier: AiImageTier, ceiling: ImageLimits): ImageLimits {
  const wanted = AI_IMAGE_TIERS[tier];

  return {
    maxPx: Math.min(wanted.maxPx, ceiling.maxPx),
    maxBytes: ceiling.maxBytes,
    quality: Math.min(wanted.quality, ceiling.quality),
  };
}

export const MULTI_IMAGE_MIN_SHARE_BYTES = 120 * 1024;

const MULTI_IMAGE_MAX_PX = 768;

export function limitsForImageCount(limits: ImageLimits, count: number): ImageLimits {
  const images = Math.max(1, Math.floor(count) || 1);
  const maxBytes = Math.floor(limits.maxBytes / images);

  return {
    ...limits,
    maxBytes,
    maxPx:
      maxBytes < MULTI_IMAGE_MIN_SHARE_BYTES
        ? Math.min(limits.maxPx, MULTI_IMAGE_MAX_PX)
        : limits.maxPx,
  };
}
