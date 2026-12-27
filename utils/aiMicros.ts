import { median } from 'simple-statistics';

import type { MicrosData } from '@/database/models/Food';
import { nutritionRules } from '@/utils/rules/nutrition';

import type { MealSchemaDialect } from './structuredDialect';

type MicroReply = {
  saturatedFat?: unknown;
  sugar?: unknown;
  sodiumMg?: unknown;
  potassiumMg?: unknown;
};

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

const ESTIMATED_MICRO_KEYS = ['saturatedFat', 'sugar', 'sodium', 'potassium'] as const;

const MICRO_PROPERTIES = {
  saturatedFat: {
    type: 'number',
    description: 'Saturated fat in grams, part of "fat"',
  },
  sugar: {
    type: 'number',
    description: 'Total sugars in grams (natural and added), part of "carbs"',
  },
  sodiumMg: {
    type: 'number',
    description: 'Sodium in milligrams, including salt added in cooking or processing',
  },
  potassiumMg: { type: 'number', description: 'Potassium in milligrams' },
};

export const asksForMicros = (dialect: MealSchemaDialect): boolean =>
  dialect === 'openai' || dialect === 'gemini' || dialect === 'claude';

export function microSchemaProperties(dialect: MealSchemaDialect): {
  properties: Record<string, object>;
  required: string[];
} {
  return asksForMicros(dialect)
    ? { properties: MICRO_PROPERTIES, required: Object.keys(MICRO_PROPERTIES) }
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

  const isStrict = dialect === 'openai';

  return {
    properties: Object.fromEntries(
      Object.entries(PRINTED_MICRO_DESCRIPTIONS).map(([key, description]) => [
        key,
        isStrict
          ? {
              type: ['number', 'null'],
              description: `${description}. null when it is not printed.`,
            }
          : { type: 'number', description: `${description}. Omit it when it is not printed.` },
      ])
    ),
    required: isStrict ? Object.keys(PRINTED_MICRO_DESCRIPTIONS) : [],
  };
}

export const statedAmount = (value: unknown): number | undefined =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : undefined;

const partOf = (amount: number | undefined, whole: number): number | undefined =>
  amount === undefined || amount > whole * (1 + MASS_TOLERANCE_SHARE) + MASS_SLACK_G
    ? undefined
    : Math.min(amount, Math.max(0, whole));

const atMost = (amount: number | undefined, limit: number): number | undefined =>
  amount === undefined || amount > limit ? undefined : amount;

export function definedMicros(micros: MicrosData): MicrosData | undefined {
  const stated = Object.entries(micros).filter(([, value]) => value !== undefined);

  return stated.length > 0 ? Object.fromEntries(stated) : undefined;
}

export function withPlausibleMicros<T extends EstimatedFood>(food: T): T {
  if (!food.microsPer100g) {
    return food;
  }

  const { microsPer100g, ...rest } = food;
  const per100g = (amount: number) => (amount / food.grams) * 100;
  const plausible =
    food.grams > 0
      ? definedMicros({
          ...microsPer100g,
          saturatedFat: partOf(microsPer100g.saturatedFat, per100g(food.fat)),
          sugar: partOf(microsPer100g.sugar, per100g(food.carbs)),
          sodium: atMost(microsPer100g.sodium, MAX_SODIUM_MG_PER_GRAM / 10),
          potassium: atMost(microsPer100g.potassium, MAX_POTASSIUM_MG_PER_GRAM / 10),
        })
      : undefined;

  return (plausible ? { ...rest, microsPer100g: plausible } : rest) as T;
}

export function readEstimatedMicros<T extends EstimatedFood>(reply: T): T {
  const { saturatedFat, sugar, sodiumMg, potassiumMg, ...food } = reply as T & MicroReply;
  const isDatabaseClaim =
    Boolean(food.foodId) && !(food.kcal > 0 || food.protein > 0 || food.carbs > 0 || food.fat > 0);
  if (isDatabaseClaim || !(food.grams > 0)) {
    return food as unknown as T;
  }

  const per100g = (value: unknown, unitsPerGram = 1): number | undefined => {
    const amount = statedAmount(value);

    return amount === undefined ? undefined : ((amount / food.grams) * 100) / unitsPerGram;
  };

  const microsPer100g = definedMicros({
    saturatedFat: per100g(saturatedFat),
    sugar: per100g(sugar),
    sodium: per100g(sodiumMg, 1000),
    potassium: per100g(potassiumMg, 1000),
  });

  return withPlausibleMicros((microsPer100g ? { ...food, microsPer100g } : food) as unknown as T);
}

export function medianMicros(
  readings: readonly (MicrosData | undefined)[]
): MicrosData | undefined {
  return definedMicros(
    Object.fromEntries(
      ESTIMATED_MICRO_KEYS.map((key) => {
        const stated = readings.flatMap((micros) => micros?.[key] ?? []);

        return [key, stated.length > 0 ? median(stated) : undefined];
      })
    )
  );
}
