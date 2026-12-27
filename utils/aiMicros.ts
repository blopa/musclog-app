import { median } from 'simple-statistics';

import type { MicrosData } from '@/database/models/Food';
import { definedMicros, MILLIGRAMS_PER_GRAM, statedNonNegativeNumber } from '@/utils/nutrientUnits';
import { nutritionRules } from '@/utils/rules/nutrition';

import { type MealSchemaDialect, optionalSchemaProperty } from './structuredDialect';

const ESTIMATED_MICROS = [
  {
    wireKey: 'saturatedFat',
    microKey: 'saturatedFat',
    unitsPerGram: 1,
    description: 'Saturated fat in grams, part of "fat"',
  },
  {
    wireKey: 'sugar',
    microKey: 'sugar',
    unitsPerGram: 1,
    description: 'Total sugars in grams (natural and added), part of "carbs"',
  },
  {
    wireKey: 'sodiumMg',
    microKey: 'sodium',
    unitsPerGram: MILLIGRAMS_PER_GRAM,
    description: 'Sodium in milligrams, including salt added in cooking or processing',
  },
  {
    wireKey: 'potassiumMg',
    microKey: 'potassium',
    unitsPerGram: MILLIGRAMS_PER_GRAM,
    description: 'Potassium in milligrams',
  },
] as const;

type MicroWireKey = (typeof ESTIMATED_MICROS)[number]['wireKey'];
type MicroReply = Partial<Record<MicroWireKey, unknown>>;

type EstimatedFood = {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  grams: number;
  foodId?: string;
  microsPer100g?: MicrosData;
};

const {
  massToleranceShare: MASS_TOLERANCE_SHARE,
  massSlackG: MASS_SLACK_G,
  maxSodiumMgPerGram: MAX_SODIUM_MG_PER_GRAM,
  maxPotassiumMgPerGram: MAX_POTASSIUM_MG_PER_GRAM,
} = nutritionRules.mealPlausibility;

const MICRO_PROPERTIES: Record<string, object> = Object.fromEntries(
  ESTIMATED_MICROS.map(({ wireKey, description }) => [wireKey, { type: 'number', description }])
);
const MICRO_REQUIRED = ESTIMATED_MICROS.map(({ wireKey }) => wireKey);

export const asksForMicros = (dialect: MealSchemaDialect): boolean =>
  dialect === 'openai' || dialect === 'gemini' || dialect === 'claude';

export function microSchemaProperties(dialect: MealSchemaDialect): {
  properties: Record<string, object>;
  required: string[];
} {
  return asksForMicros(dialect)
    ? { properties: MICRO_PROPERTIES, required: MICRO_REQUIRED }
    : { properties: {}, required: [] };
}

const PRINTED_MICRO_DESCRIPTIONS = {
  saturatedFat: 'Saturated fat in grams',
  sugar: 'Sugars in grams',
  salt: 'Salt in grams, only when the label prints "salt"',
  sodiumMg: 'Sodium in milligrams, only when the label prints "sodium"',
};

export function printedMicroSchemaProperties(dialect: MealSchemaDialect): {
  properties: Record<string, object>;
  required: string[];
} {
  if (!asksForMicros(dialect)) {
    return { properties: {}, required: [] };
  }

  return {
    properties: Object.fromEntries(
      Object.entries(PRINTED_MICRO_DESCRIPTIONS).map(([key, description]) => [
        key,
        optionalSchemaProperty(dialect, 'number', description, 'when it is not printed.'),
      ])
    ),
    required: dialect === 'openai' ? Object.keys(PRINTED_MICRO_DESCRIPTIONS) : [],
  };
}

export const statedAmount = statedNonNegativeNumber;
export { definedMicros };

const partOf = (amount: number | undefined, whole: number): number | undefined =>
  amount === undefined || amount > whole * (1 + MASS_TOLERANCE_SHARE) + MASS_SLACK_G
    ? undefined
    : Math.min(amount, Math.max(0, whole));

const atMost = (amount: number | undefined, limit: number): number | undefined =>
  amount === undefined || amount > limit ? undefined : amount;

/**
 * Clamps or discards implausible per-100g micronutrients against per-100g fat/carbs and upper bounds.
 */
export function plausibleMicrosPer100g(
  micros: MicrosData,
  macrosPer100g: { fat: number; carbs: number }
): MicrosData | undefined {
  return definedMicros({
    ...micros,
    saturatedFat: partOf(micros.saturatedFat, macrosPer100g.fat),
    sugar: partOf(micros.sugar, macrosPer100g.carbs),
    sodium: atMost(micros.sodium, MAX_SODIUM_MG_PER_GRAM / 10),
    potassium: atMost(micros.potassium, MAX_POTASSIUM_MG_PER_GRAM / 10),
  });
}

export function withPlausibleMicros<T extends EstimatedFood>(food: T): T {
  if (!food.microsPer100g) {
    return food;
  }

  const per100g = (amount: number) => (amount / food.grams) * 100;
  const plausible =
    food.grams > 0
      ? plausibleMicrosPer100g(food.microsPer100g, {
          fat: per100g(food.fat),
          carbs: per100g(food.carbs),
        })
      : undefined;

  const copy: T = Object.assign({}, food);
  if (plausible) {
    const asEstimated: EstimatedFood = copy;
    asEstimated.microsPer100g = plausible;
  } else {
    Reflect.deleteProperty(copy, 'microsPer100g');
  }

  return copy;
}

export function readEstimatedMicros<T extends EstimatedFood>(reply: T & MicroReply): T {
  const food: T = Object.assign({}, reply);
  for (const { wireKey } of ESTIMATED_MICROS) {
    Reflect.deleteProperty(food, wireKey);
  }

  const isDatabaseClaim =
    Boolean(food.foodId) && !(food.kcal > 0 || food.protein > 0 || food.carbs > 0 || food.fat > 0);
  if (isDatabaseClaim || !(food.grams > 0)) {
    return food;
  }

  const per100g = (value: unknown, unitsPerGram = 1): number | undefined => {
    const amount = statedAmount(value);

    return amount === undefined ? undefined : ((amount / food.grams) * 100) / unitsPerGram;
  };

  const wire: MicroReply = reply;
  const microsPer100g = definedMicros(
    Object.fromEntries(
      ESTIMATED_MICROS.map(({ wireKey, microKey, unitsPerGram }) => [
        microKey,
        per100g(wire[wireKey], unitsPerGram),
      ])
    )
  );

  if (microsPer100g) {
    const asEstimated: EstimatedFood = food;
    asEstimated.microsPer100g = microsPer100g;
  }

  return withPlausibleMicros(food);
}

export function medianMicros(
  readings: readonly (MicrosData | undefined)[]
): MicrosData | undefined {
  return definedMicros(
    Object.fromEntries(
      ESTIMATED_MICROS.map(({ microKey }) => {
        const stated = readings.flatMap((micros) => micros?.[microKey] ?? []);

        return [microKey, stated.length > 0 ? median(stated) : undefined];
      })
    )
  );
}
