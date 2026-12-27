import { median } from 'simple-statistics';

import type { MicrosData } from '@/database/models/Food';
import { definedMicros, MILLIGRAMS_PER_GRAM, statedNonNegativeNumber } from '@/utils/nutrientUnits';
import { nutritionRules } from '@/utils/rules/nutrition';

import {
  isCloudDialect,
  type MealSchemaDialect,
  optionalSchemaProperty,
} from './structuredDialect';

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

const WIRE_KEYS: ReadonlySet<string> = new Set(ESTIMATED_MICROS.map(({ wireKey }) => wireKey));

type MicroBearingFood = {
  carbs: number;
  fat: number;
  grams: number;
  microsPer100g?: MicrosData;
};

type EstimatedFood = MicroBearingFood & {
  kcal: number;
  protein: number;
  foodId?: string;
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

export function microSchemaProperties(dialect: MealSchemaDialect): {
  properties: Record<string, object>;
  required: string[];
} {
  return isCloudDialect(dialect)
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
  if (!isCloudDialect(dialect)) {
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

const partOf = (amount: number | undefined, whole: number): number | undefined =>
  amount === undefined || amount > whole * (1 + MASS_TOLERANCE_SHARE) + MASS_SLACK_G
    ? undefined
    : Math.min(amount, Math.max(0, whole));

const atMost = (amount: number | undefined, limit: number): number | undefined =>
  amount === undefined || amount > limit ? undefined : amount;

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

export function withPlausibleMicros<T extends MicroBearingFood>(food: T): T {
  const { microsPer100g, ...rest } = food;
  if (!microsPer100g) {
    return food;
  }

  const per100g = (amount: number) => (amount / food.grams) * 100;
  const plausible =
    food.grams > 0
      ? plausibleMicrosPer100g(microsPer100g, {
          fat: per100g(food.fat),
          carbs: per100g(food.carbs),
        })
      : undefined;

  return (plausible ? { ...rest, microsPer100g: plausible } : rest) as T;
}

export function readEstimatedMicros<T extends EstimatedFood>(reply: T & MicroReply): T {
  const food = Object.fromEntries(
    Object.entries(reply).filter(([key]) => !WIRE_KEYS.has(key))
  ) as T;

  const isDatabaseClaim =
    Boolean(food.foodId) && !(food.kcal > 0 || food.protein > 0 || food.carbs > 0 || food.fat > 0);
  if (isDatabaseClaim || !(food.grams > 0)) {
    return food;
  }

  const per100g = (value: unknown, unitsPerGram: number): number | undefined => {
    const amount = statedNonNegativeNumber(value);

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

  return microsPer100g ? withPlausibleMicros({ ...food, microsPer100g }) : food;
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
