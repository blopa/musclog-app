import { type FoodSearchSource, isFoodSourceEnabled } from '@/constants/settings';
import type { MicrosData } from '@/database/models/Food';
import { fetchOFFProductByBarcode, fetchUSDAProductById } from '@/hooks/useFoodProductDetails';
import { isSuccessFoodDetailProductState } from '@/types/guards/openFoodFacts';
import {
  parseProductNutritionPer100g,
  reviewedMicrosFromNutrition,
} from '@/utils/externalFoodProduct';
import type { VolumeEntry } from '@/utils/foodVolume';
import { isRecord } from '@/utils/isRecord';
import {
  isPlausibleMealPlanNutrition,
  MEAL_PLAN_MAX_INGREDIENTS,
  type MealPlanIngredient,
  type MealPlanNutritionPer100g,
  mealPlanNutritionSchema,
  type MealPlanV1,
} from '@/utils/mealPlanContract';
import type { OpenFoodFactsNutritionProduct } from '@/utils/offNutriments';
import { parseOpenFoodFactsNutritionPer100g } from '@/utils/openFoodFactsMapper';
import { getProductName } from '@/utils/productName';
import { mapUSDANutritient } from '@/utils/usdaMapper';

export type MealPlanNutritionStatus = 'provider' | 'provided-fallback' | 'ai-estimate';
export type ResolvedMealPlanIngredient = MealPlanIngredient & {
  volume?: VolumeEntry;
  nutritionStatus: MealPlanNutritionStatus;
  microsPer100g?: MicrosData;
  providerName?: string;
};
export type ResolvedMealPlan = Omit<MealPlanV1, 'recipes'> & {
  recipes: (Omit<MealPlanV1['recipes'][number], 'ingredients'> & {
    ingredients: ResolvedMealPlanIngredient[];
  })[];
};
type ProviderSource = Exclude<MealPlanIngredient['source'], 'ai'>;
type ProviderNutrition = {
  nutritionPer100g: MealPlanNutritionPer100g;
  microsPer100g?: MicrosData;
  name?: string;
};
export type MealPlanCheckProgress = { checked: number; total: number };
type ProviderLookup = (
  source: ProviderSource,
  externalId: string,
  signal: AbortSignal
) => Promise<ProviderNutrition | null>;

const TOTAL_TIMEOUT_MS = 12_000;
const CONCURRENCY = 4;

function finiteNumber(value: unknown): number | undefined {
  if (
    typeof value !== 'number' &&
    !(typeof value === 'string' && /^\d+(?:[.,]\d+)?$/.test(value))
  ) {
    return undefined;
  }

  const number = typeof value === 'string' ? Number(value.replace(',', '.')) : value;
  return Number.isFinite(number) && number >= 0 ? number : undefined;
}

function readProviderNutrition(input: unknown): MealPlanNutritionPer100g | null {
  const validated = mealPlanNutritionSchema.safeParse(input);
  return validated.success && isPlausibleMealPlanNutrition(validated.data) ? validated.data : null;
}

function readUSDAFood(food: Awaited<ReturnType<typeof fetchUSDAProductById>>, id: string) {
  if (!food || String(food.fdcId) !== id) {
    return null;
  }

  // Branded FDC liquid labels can be per 100 mL. Do not silently use them as per 100 g.
  if ('servingSizeUnit' in food && /^(ml|l|fl\s?oz)$/i.test(String(food.servingSizeUnit))) {
    return null;
  }

  const pick = (...codes: string[]) => {
    for (const code of codes) {
      const value = finiteNumber(mapUSDANutritient(food.foodNutrients, code));
      if (value !== undefined) {
        return value;
      }
    }

    return undefined;
  };

  return readProviderNutrition({
    calories: pick('1008', '208', '2048', '2047'),
    protein: pick('1003', '203'),
    carbs: pick('1005', '205'),
    fat: pick('1004', '204'),
    fiber: pick('1079', '291'),
  });
}

function barcodeKey(code: string | number): string {
  return String(code).replace(/^0+(?=\d)/, '');
}

function offPer100g(state: Awaited<ReturnType<typeof fetchOFFProductByBarcode>>, id: string) {
  if (!isSuccessFoodDetailProductState(state)) {
    return null;
  }

  const product = state.product;
  const raw = product as unknown as Record<string, unknown>;
  const envelope = state as unknown as Record<string, unknown>;
  const code = raw.code ?? envelope.code;
  if (
    (typeof code !== 'string' && typeof code !== 'number') ||
    barcodeKey(code) !== barcodeKey(id)
  ) {
    return null;
  }

  const nutrition = isRecord(raw.nutrition) ? raw.nutrition : {};
  const aggregated = isRecord(nutrition.aggregated_set) ? nutrition.aggregated_set : undefined;
  const volume = (value: unknown) =>
    typeof value === 'string' && /(?:^|\d\s*)(?:ml|cl|dl|l|fl\s?oz)\b/i.test(value);
  if (
    volume(aggregated?.per_unit) ||
    volume(raw.nutrition_data_per) ||
    (aggregated?.per_unit !== 'g' &&
      (volume(raw.product_quantity_unit) || volume(raw.serving_size)))
  ) {
    return null;
  }

  const legacy = isRecord(raw.nutriments) ? raw.nutriments : {};
  const modern = aggregated && isRecord(aggregated.nutrients) ? aggregated.nutrients : aggregated;
  const isMassSet = aggregated?.per_unit === 'g' && finiteNumber(aggregated.per_quantity) === 100;
  const normalized: Record<string, number> = {};
  for (const key of [
    'energy-kcal',
    'proteins',
    'carbohydrates',
    'carbohydrates-total',
    'fat',
    'fiber',
    'alcohol',
  ]) {
    const node = modern?.[key];
    const value =
      finiteNumber(legacy[key + '_100g']) ??
      (isRecord(node)
        ? (finiteNumber(node.value_per_100g) ?? (isMassSet ? finiteNumber(node.value) : undefined))
        : undefined);
    if (value !== undefined) {
      normalized[key + '_100g'] = value;
    }
  }

  if (
    ['energy-kcal', 'proteins', 'carbohydrates', 'fat'].some(
      (key) => normalized[key + '_100g'] === undefined
    ) ||
    (normalized.fiber_100g === undefined && normalized['carbohydrates-total_100g'] === undefined)
  ) {
    return null;
  }

  // Reuse Musclog's OFF mapping to normalize label-dependent net/total carbohydrate semantics.
  const { nutrition: mapped } = parseOpenFoodFactsNutritionPer100g({
    nutriments: normalized,
  } as OpenFoodFactsNutritionProduct);
  return readProviderNutrition({
    calories: mapped.calories,
    protein: mapped.protein,
    carbs: mapped.carbs,
    fat: mapped.fat,
    fiber: mapped.fiber,
  });
}

const lookupProvider: ProviderLookup = async (source, id, signal) => {
  if (source === 'usda') {
    // Match the existing app setup. Without a configured key use the provided nutrition instead.
    if (!process.env.EXPO_PUBLIC_USDA_API_KEY) {
      return null;
    }

    const product = await fetchUSDAProductById(id, signal);
    const nutritionPer100g = readUSDAFood(product, id);
    const result = getProductName(product);
    return nutritionPer100g && product
      ? {
          nutritionPer100g,
          microsPer100g: reviewedMicrosFromNutrition(parseProductNutritionPer100g('usda', product)),
          name: result.found ? result.name : undefined,
        }
      : null;
  }

  const state = await fetchOFFProductByBarcode(id, signal);
  const nutritionPer100g = offPer100g(state, id);
  const result = getProductName(state);
  return nutritionPer100g && isSuccessFoodDetailProductState(state)
    ? {
        nutritionPer100g,
        microsPer100g: reviewedMicrosFromNutrition(
          parseProductNutritionPer100g('openfood', state.product)
        ),
        name: result.found ? result.name : undefined,
      }
    : null;
};

function keyFor(source: ProviderSource, id: string) {
  return source + ':' + (source === 'off' ? barcodeKey(id) : id);
}

function abortError(): Error {
  const error = new Error('Meal plan review cancelled');
  error.name = 'AbortError';
  return error;
}

function getWithAbort(
  lookup: ProviderLookup,
  source: ProviderSource,
  id: string,
  signal: AbortSignal
): Promise<ProviderNutrition | null> {
  if (signal.aborted) {
    return Promise.resolve(null);
  }

  return new Promise((resolve) => {
    const onAbort = () => resolve(null);
    signal.addEventListener('abort', onAbort, { once: true });
    Promise.resolve()
      .then(() => (signal.aborted ? null : lookup(source, id, signal)))
      .then(resolve, () => resolve(null))
      .finally(() => signal.removeEventListener('abort', onAbort));
  });
}

/** Read-only. Only fixed-provider IDs go over the network, never the plan, notes or quantities. */
export async function resolveMealPlanIngredients(
  plan: MealPlanV1,
  options: {
    signal?: AbortSignal;
    lookup?: ProviderLookup;
    foodSearchSource?: FoodSearchSource;
    onProgress?: (progress: MealPlanCheckProgress) => void;
  } = {}
): Promise<ResolvedMealPlan> {
  if (options.signal?.aborted) {
    throw abortError();
  }

  const provided = new Map<string, { source: ProviderSource; id: string }>();
  for (const recipe of plan.recipes) {
    for (const food of recipe.ingredients) {
      if (
        food.source !== 'ai' &&
        (options.foodSearchSource === undefined ||
          isFoodSourceEnabled(
            options.foodSearchSource,
            food.source === 'off' ? 'openfood' : 'usda'
          ))
      ) {
        provided.set(keyFor(food.source, food.externalId), {
          source: food.source,
          id: food.externalId,
        });
      }
    }
  }

  const controller = new AbortController();
  const cancel = () => controller.abort();
  options.signal?.addEventListener('abort', cancel, { once: true });
  const timer = setTimeout(cancel, TOTAL_TIMEOUT_MS);
  const pending = [...provided].slice(0, MEAL_PLAN_MAX_INGREDIENTS);
  const verified = new Map<string, ProviderNutrition>();
  let next = 0;
  let checked = 0;
  options.onProgress?.({ checked, total: pending.length });
  try {
    await Promise.all(
      Array.from({ length: Math.min(CONCURRENCY, pending.length) }, async () => {
        while (!controller.signal.aborted && next < pending.length) {
          const [key, { source, id }] = pending[next++];
          const result = await getWithAbort(
            options.lookup ?? lookupProvider,
            source,
            id,
            controller.signal
          );
          if (result && readProviderNutrition(result.nutritionPer100g)) {
            verified.set(key, result);
          }

          if (!controller.signal.aborted) {
            checked += 1;
            options.onProgress?.({ checked, total: pending.length });
          }
        }
      })
    );
  } finally {
    clearTimeout(timer);
    options.signal?.removeEventListener('abort', cancel);
  }

  if (options.signal?.aborted) {
    throw abortError();
  }

  return {
    ...plan,
    recipes: plan.recipes.map((recipe) => ({
      ...recipe,
      ingredients: recipe.ingredients.map((food): ResolvedMealPlanIngredient => {
        if (food.source === 'ai') {
          return { ...food, nutritionStatus: 'ai-estimate' };
        }

        const match = verified.get(keyFor(food.source, food.externalId));
        return match
          ? {
              ...food,
              nutritionPer100g: match.nutritionPer100g,
              nutritionStatus: 'provider',
              ...(match.microsPer100g !== undefined ? { microsPer100g: match.microsPer100g } : {}),
              ...(match.name ? { providerName: match.name.trim().slice(0, 120) } : {}),
            }
          : { ...food, nutritionStatus: 'provided-fallback' };
      }),
    })),
  };
}
