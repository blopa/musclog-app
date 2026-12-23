import type { default as Food, MicrosData } from '@/database/models/Food';
import { FoodMealTrackingActionService } from '@/database/services/FoodMealTrackingActionService';
import { FoodService } from '@/database/services/FoodService';
import { NutritionService } from '@/database/services/NutritionService';
import type { UnifiedFoodResult } from '@/hooks/useUnifiedFoodSearch';
import type { SearchResultProduct } from '@/types/openFoodFacts';
import type { TrackMealIngredient } from '@/utils/coachAI';
import { microsFromNutrition, parseProductNutritionPer100g } from '@/utils/externalFoodProduct';
import { resolveRoundedPer100gCaloriesForDisplay } from '@/utils/inferCaloriesFromMacros';
import type { USDAFood } from '@/utils/usdaMapper';

export const REFUSED_PICKS = {
  perServing: 'food.estimateReview.perServing',
  noNutrition: 'food.estimateReview.noNutrition',
  mealUnusable: 'food.estimateReview.mealUnusable',
} as const;

export type PickedFoodReplacement =
  | { ok: true; ingredient: TrackMealIngredient; microsPer100g?: MicrosData }
  | { ok: false; reason: 'perServing' | 'noNutrition' };

export async function savePickedFood(
  picked: UnifiedFoodResult
): Promise<Food | null | 'noNutrition'> {
  if (picked.source === 'local' || picked.source === 'foundation') {
    return picked._raw as Food;
  }

  if (
    picked.calories === undefined &&
    picked.protein === undefined &&
    picked.carbs === undefined &&
    picked.fat === undefined
  ) {
    return 'noNutrition';
  }

  const saved =
    picked.source === 'openfood'
      ? await FoodService.getFoodByBarcode(picked.id)
      : await FoodService.getFoodByExternalId(picked.id);
  if (saved) {
    return saved;
  }

  const nutrition = parseProductNutritionPer100g(
    picked.source,
    picked._raw as SearchResultProduct | USDAFood
  );
  if (nutrition.calories <= 0) {
    nutrition.calories = resolveRoundedPer100gCaloriesForDisplay(nutrition);
  }

  return FoodMealTrackingActionService.createFoodFromExternalProduct({
    productDetails: null,
    refetchedProductDetails: null,
    productFromSearch: { ...(picked._raw as object), source: picked.source },
    barcode: picked.source === 'openfood' ? picked.id : null,
    matchedPortion: null,
    nutrition: {
      nutritionalData: nutrition,
      effectiveMicrosPer100g: microsFromNutrition(nutrition),
      editedOverrides: null,
    },
    isFavorite: false,
  });
}

export async function ingredientFromPickedFood(
  ingredient: TrackMealIngredient,
  picked: UnifiedFoodResult
): Promise<PickedFoodReplacement> {
  const food = await savePickedFood(picked);
  if (food === 'noNutrition') {
    return { ok: false, reason: 'noNutrition' };
  }

  if (!food) {
    throw new Error('Picked food could not be saved');
  }

  if (!food.canScaleByGrams) {
    return { ok: false, reason: 'perServing' };
  }

  const [replacement] = await NutritionService.normalizeAiMealIngredients([
    { ...ingredient, foodId: food.id },
  ]);
  return { ok: true, ingredient: replacement, microsPer100g: food.micros };
}
