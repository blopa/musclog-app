import { type AiImageTier, DEFAULT_AI_IMAGE_TIER, type ImageLimits } from '@/utils/aiImagePlan';

export type PreparedImage = { base64: string; mimeType: string };

export async function loadAiImageTier(): Promise<AiImageTier> {
  return DEFAULT_AI_IMAGE_TIER;
}

export async function resizeForAi(
  base64: string,
  mimeType: string,
  _limits: ImageLimits
): Promise<PreparedImage> {
  return { base64, mimeType };
}

export async function prepareOwnKeyImage(
  base64: string,
  mimeType: string,
  _count: number = 1
): Promise<PreparedImage> {
  return { base64, mimeType };
}

export async function prepareOnDeviceImage(
  base64: string,
  mimeType: string
): Promise<PreparedImage> {
  return { base64, mimeType };
}
