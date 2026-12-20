import { database } from '@/database/database-instance';
import type Food from '@/database/models/Food';
import type FoodFoodPortion from '@/database/models/FoodFoodPortion';
import type FoodPortion from '@/database/models/FoodPortion';
import {
  type FoodShareEnvelope,
  type FoodSharePortion,
  MUSCLOG_SHARE_ENVELOPE_VERSION,
} from '@/utils/share/shareEnvelope';
import { FOOD_SHARE_SPEC } from '@/utils/share/shareKinds';
import { type ShareBuild, shareSenderPayload } from '@/utils/share/shareSenderPayload';

import {
  applyShareImage,
  isActive,
  optionalNumber,
  prepareShareImage,
  shareRow,
} from './shareRecords';

export interface BuildFoodShareOptions {
  includeImage: boolean;
}

function isCarriablePortion(portion: FoodPortion, foodId: string): boolean {
  return !portion.ownerType || (portion.ownerType === 'food' && portion.ownerId === foodId);
}

export async function buildFoodShareEnvelope(
  foodId: string,
  options: BuildFoodShareOptions
): Promise<ShareBuild<FoodShareEnvelope>> {
  const food = await database.get<Food>('foods').find(foodId);
  if (!isActive(food)) {
    throw new Error('Food not found');
  }

  const links = await food.foodPortions.fetch();
  const resolved = await Promise.all(
    links.map(async (link) => {
      if (!isActive(link)) {
        return undefined;
      }

      try {
        const portion = await link.foodPortion;
        return isActive(portion) && isCarriablePortion(portion, food.id)
          ? { link, portion }
          : undefined;
      } catch {
        return undefined;
      }
    })
  );

  const portionLinks: FoodFoodPortion[] = [];
  const portions = new Map<string, FoodPortion>();
  const summaryPortions: FoodSharePortion[] = [];
  for (const entry of resolved) {
    if (!entry) {
      continue;
    }

    portionLinks.push(entry.link);
    portions.set(entry.portion.id, entry.portion);
    summaryPortions.push({
      gramWeight: optionalNumber(entry.portion.gramWeight),
      isDefault: Boolean(entry.link.isDefault),
      name: entry.portion.name,
    });
  }

  const foodRow = shareRow(food);
  const image = await prepareShareImage(food.imageUrl, 'foodImage', options.includeImage);
  applyShareImage(foodRow, 'image_url', image);

  return {
    envelope: {
      _musclogShare: MUSCLOG_SHARE_ENVELOPE_VERSION,
      ...(image.asset ? { assets: { foodImage: image.asset } } : undefined),
      createdAtMs: Date.now(),
      kind: 'food',
      kindVersion: FOOD_SHARE_SPEC.kindVersion,
      records: {
        food_food_portions: portionLinks.map(shareRow),
        food_portions: [...portions.values()].map(shareRow),
        foods: [foodRow],
      },
      rootId: food.id,
      rootTable: FOOD_SHARE_SPEC.rootTable,
      summary: {
        brand: food.brand || undefined,
        description: food.description || undefined,
        hasImage: Boolean(image.value),
        name: food.name,
        nutrients: {
          calories: food.calories,
          carbs: food.carbs,
          fat: food.fat,
          fiber: food.fiber,
          protein: food.protein,
        },
        nutritionBasis: food.resolvedNutritionBasis,
        portions: summaryPortions,
      },
    },
    photo: image.outcome,
  };
}

export async function buildFoodSharePayload(foodId: string, options: BuildFoodShareOptions) {
  return shareSenderPayload(await buildFoodShareEnvelope(foodId, options));
}
