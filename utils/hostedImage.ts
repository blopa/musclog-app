import { fetchPremiumConfig } from '@/services/premium/premiumService';
import { loadAiImageTier, type PreparedImage, resizeForAi } from '@/utils/aiImage';
import { type ImageLimits, limitsForTier } from '@/utils/aiImagePlan';
import { HostedAiError } from '@/utils/hostedAiError';
import {
  DEFAULT_HOSTED_IMAGE,
  DEFAULT_HOSTED_MAX_IMAGES,
  effectiveImageLimits,
} from '@/utils/premium/hostedImagePlan';

type HostedPhotoConfig = { limits: ImageLimits; visionEnabled: boolean | null };

async function loadPhotoConfig(count: number): Promise<HostedPhotoConfig> {
  const tier = await loadAiImageTier();

  try {
    const result = await fetchPremiumConfig();

    if (result.ok) {
      return {
        limits: limitsForTier(
          tier,
          effectiveImageLimits(result.value.image, {
            count,
            bodyMaxBytes: result.value.image?.bodyMaxBytes,
          })
        ),
        visionEnabled: result.value.visionEnabled,
      };
    }
  } catch {}

  return {
    limits: limitsForTier(tier, effectiveImageLimits(DEFAULT_HOSTED_IMAGE, { count })),
    visionEnabled: null,
  };
}

export async function prepareHostedImage(
  base64: string,
  mimeType: string,
  count: number = 1
): Promise<PreparedImage> {
  const { limits, visionEnabled } = await loadPhotoConfig(count);

  if (visionEnabled === false) {
    throw new HostedAiError('unavailable');
  }

  return resizeForAi(base64, mimeType, limits);
}

export async function loadHostedMaxImages(): Promise<number> {
  try {
    const result = await fetchPremiumConfig();

    if (result.ok && result.value.visionEnabled) {
      return result.value.image?.maxImages ?? DEFAULT_HOSTED_MAX_IMAGES;
    }
  } catch {}

  return DEFAULT_HOSTED_MAX_IMAGES;
}
