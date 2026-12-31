import type { default as Food } from '@/database/models/Food';
import { FoodMealTrackingActionService } from '@/database/services/FoodMealTrackingActionService';
import { FoodService } from '@/database/services/FoodService';
import { NutritionService } from '@/database/services/NutritionService';
import type { UnifiedFoodResult } from '@/hooks/useUnifiedFoodSearch';
import type { SearchResultProduct } from '@/types/openFoodFacts';
import type { CnfProduct } from '@/utils/cnf/cnfTypes';
import type { TrackMealIngredient } from '@/utils/coachNutritionTypes';
import { microsFromNutrition, parseProductNutritionPer100g } from '@/utils/externalFoodProduct';
import { resolveRoundedPer100gCaloriesForDisplay } from '@/utils/inferCaloriesFromMacros';
import type { MicrosData } from '@/utils/microsData';
import type { USDAFood } from '@/utils/usdaMapper';

export const REFUSED_PICKS = {
  perServing: 'food.estimateReview.perServing',
  noNutrition: 'food.estimateReview.noNutrition',
  mealUnusable: 'food.estimateReview.mealUnusable',
} as const;

export type PickedResolution<T> =
  { ok: true; value: T } | { ok: false; reason: keyof typeof REFUSED_PICKS };

export type PickedRow = { row: TrackMealIngredient; microsPer100g?: MicrosData };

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
    picked._raw as SearchResultProduct | USDAFood | CnfProduct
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

export async function resolvePickedFood(
  picked: UnifiedFoodResult
): Promise<PickedResolution<Food>> {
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

  return { ok: true, value: food };
}

export async function normalizePickedFood(
  ingredient: TrackMealIngredient,
  food: Food
): Promise<PickedRow> {
  const [row] = await NutritionService.normalizeAiMealIngredients([
    { ...ingredient, foodId: food.id },
  ]);
  return { row, microsPer100g: food.micros };
}

export async function ingredientFromPickedFood(
  ingredient: TrackMealIngredient,
  picked: UnifiedFoodResult
): Promise<PickedResolution<PickedRow>> {
  const resolved = await resolvePickedFood(picked);
  if (!resolved.ok) {
    return resolved;
  }

  return { ok: true, value: await normalizePickedFood(ingredient, resolved.value) };
}
