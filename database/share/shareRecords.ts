import type Food from '@/database/models/Food';
import type FoodFoodPortion from '@/database/models/FoodFoodPortion';
import type FoodPortion from '@/database/models/FoodPortion';
import { createThumbnail } from '@/utils/file';
import {
  OPTICAL_EXPORT_VERSION_SHARE,
  OPTICAL_PAYLOAD_KIND_SHARE,
} from '@/utils/optical/container';
import {
  type MealShareIngredient,
  type MusclogShareEnvelope,
  SHARE_ASSET_REF_PREFIX,
  type ShareAsset,
  type ShareRow,
} from '@/utils/share/shareEnvelope';

const SHARE_THUMBNAIL_WIDTH = 400;

export type SharePhotoOutcome = 'embedded' | 'linked' | 'none' | 'unavailable';

export interface ShareBuild<TEnvelope extends MusclogShareEnvelope = MusclogShareEnvelope> {
  envelope: TEnvelope;
  photo: SharePhotoOutcome;
}

export function shareSenderPayload(build: ShareBuild) {
  return {
    exportVersion: OPTICAL_EXPORT_VERSION_SHARE,
    json: JSON.stringify(build.envelope),
    payloadKind: OPTICAL_PAYLOAD_KIND_SHARE,
    photo: build.photo,
  };
}

export function shareRow(model: { id: string; _raw?: Record<string, unknown> }): ShareRow {
  const raw = { ...(model._raw ?? {}), id: model.id };
  return Object.fromEntries(
    Object.entries(raw).filter(
      ([key, value]) =>
        !['_changed', '_status', 'deleted_at'].includes(key) &&
        value !== null &&
        value !== undefined &&
        value !== ''
    )
  );
}

export function ingredientUnit(
  food: Food,
  portion: FoodPortion | undefined
): MealShareIngredient['unit'] {
  if (food.resolvedNutritionBasis === 'per_serving') {
    return 'serving';
  }

  return portion ? 'portion' : 'g';
}

export function isActive(model: { deletedAt?: number } | null | undefined): boolean {
  return Boolean(model && model.deletedAt == null);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

export async function defaultPortionLink(
  food: Food
): Promise<{ link: FoodFoodPortion; portion: FoodPortion } | undefined> {
  try {
    const links = await food.foodPortions.fetch();
    for (const link of links) {
      if (link.isDefault && isActive(link)) {
        const portion = await link.foodPortion;
        if (isActive(portion)) {
          return { link, portion };
        }
      }
    }
  } catch {
    return undefined;
  }

  return undefined;
}

export function optionalNumber(value: null | number | undefined): number | undefined {
  return isFiniteNumber(value) ? value : undefined;
}

export function isRemoteImageUrl(url: string): boolean {
  return /^https?:\/\//i.test(url);
}

export interface PreparedShareImage {
  value?: string;
  asset?: ShareAsset;
  outcome: SharePhotoOutcome;
}

export async function prepareShareImage(
  imageUrl: null | string | undefined,
  assetId: string,
  includeImage: boolean
): Promise<PreparedShareImage> {
  if (!includeImage || !imageUrl) {
    return { outcome: 'none' };
  }

  if (isRemoteImageUrl(imageUrl)) {
    return { outcome: 'linked', value: imageUrl };
  }

  try {
    const thumbnail = await createThumbnail(imageUrl, SHARE_THUMBNAIL_WIDTH);
    if (!thumbnail.base64) {
      return { outcome: 'unavailable' };
    }

    return {
      asset: {
        base64: thumbnail.base64,
        height: thumbnail.height,
        mime: 'image/jpeg',
        width: thumbnail.width,
      },
      outcome: 'embedded',
      value: `${SHARE_ASSET_REF_PREFIX}${assetId}`,
    };
  } catch {
    return { outcome: 'unavailable' };
  }
}

export function applyShareImage(row: ShareRow, column: string, image: PreparedShareImage): void {
  if (image.value) {
    row[column] = image.value;
  } else {
    delete row[column];
  }
}

export function applyCarriedFoodImage(row: ShareRow, includeImage: boolean): void {
  const url = typeof row.image_url === 'string' ? row.image_url : undefined;
  if (!url || !includeImage || !isRemoteImageUrl(url)) {
    delete row.image_url;
  }
}
