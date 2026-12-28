import { documentParser } from '@/utils/openLinkDocument';

import {
  type FoodLogDraft,
  type FoodLogParseError,
  MAX_FOOD_LOG_BYTES,
  normalizeFoodLog,
} from './contract';

export type FoodLogParseResult =
  { ok: true; log: FoodLogDraft; skippedFoods: number } | { ok: false; error: FoodLogParseError };

const withoutNutrients = ({ meals }: FoodLogDraft): string =>
  JSON.stringify(
    meals.map((meal) => ({
      ...meal,
      foods: meal.foods.map(({ nutrients: _, ...food }) => food),
    }))
  );

const nutrientCount = ({ meals }: FoodLogDraft): number =>
  meals
    .flatMap((meal) => meal.foods)
    .reduce((count, food) => count + Object.keys(food.nutrients ?? {}).length, 0);

const addsNutrients = (block: FoodLogParseResult, link: FoodLogParseResult): boolean =>
  block.ok &&
  link.ok &&
  withoutNutrients(block.log) === withoutNutrients(link.log) &&
  nutrientCount(block.log) > nutrientCount(link.log);

export const parseFoodLogText = documentParser<FoodLogParseResult>({
  kind: 'food',
  maxBytes: MAX_FOOD_LOG_BYTES,
  normalize: normalizeFoodLog,
  fail: (error) => ({ ok: false, error }),
  prefersBlock: addsNutrients,
});
