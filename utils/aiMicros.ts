import type { MicrosData } from '@/database/models/Food';
import { microCeilingGrams } from '@/utils/microCeilings';
import { definedMicros, MICROGRAMS_PER_GRAM, MILLIGRAMS_PER_GRAM } from '@/utils/nutrientUnits';
import { nutritionRules } from '@/utils/rules/nutrition';

import {
  isCloudDialect,
  type MealSchemaDialect,
  optionalSchemaProperty,
} from './structuredDialect';

const {
  massToleranceShare: MASS_TOLERANCE_SHARE,
  massSlackG: MASS_SLACK_G,
  maxSodiumMgPerGram: MAX_SODIUM_MG_PER_GRAM,
  maxPotassiumMgPerGram: MAX_POTASSIUM_MG_PER_GRAM,
} = nutritionRules.mealPlausibility;

const { maxPer100g: MAX_PER_100G } = nutritionRules.nutrientEstimates;

const GRAM_LIMITS_PER_100G: Record<string, number> = {
  sodium: MAX_SODIUM_MG_PER_GRAM / 10,
  potassium: MAX_POTASSIUM_MG_PER_GRAM / 10,
  calcium: MAX_PER_100G.calciumMg / MILLIGRAMS_PER_GRAM,
  iron: MAX_PER_100G.ironMg / MILLIGRAMS_PER_GRAM,
  magnesium: MAX_PER_100G.magnesiumMg / MILLIGRAMS_PER_GRAM,
  zinc: MAX_PER_100G.zincMg / MILLIGRAMS_PER_GRAM,
  vitaminC: MAX_PER_100G.vitaminCMg / MILLIGRAMS_PER_GRAM,
  vitaminE: MAX_PER_100G.vitaminEMg / MILLIGRAMS_PER_GRAM,
  vitaminA: MAX_PER_100G.vitaminAMcg / MICROGRAMS_PER_GRAM,
  vitaminD: MAX_PER_100G.vitaminDMcg / MICROGRAMS_PER_GRAM,
  vitaminK: MAX_PER_100G.vitaminKMcg / MICROGRAMS_PER_GRAM,
  vitaminB12: MAX_PER_100G.vitaminB12Mcg / MICROGRAMS_PER_GRAM,
  folate: MAX_PER_100G.folateMcg / MICROGRAMS_PER_GRAM,
};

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

export function plausibleMicrosPer100g(
  micros: MicrosData,
  macrosPer100g: { fat: number; carbs: number }
): MicrosData | undefined {
  const withinLimits = Object.fromEntries(
    Object.entries(micros).filter(
      ([key, amount]) =>
        amount === undefined ||
        amount <= (GRAM_LIMITS_PER_100G[key] ?? microCeilingGrams(key) ?? Number.POSITIVE_INFINITY)
    )
  );

  return definedMicros({
    ...withinLimits,
    saturatedFat: partOf(micros.saturatedFat, macrosPer100g.fat),
    sugar: partOf(micros.sugar, macrosPer100g.carbs),
  });
}
