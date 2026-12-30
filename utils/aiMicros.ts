import type { MicrosData } from '@/database/models/Food';
import { microCeilingGrams } from '@/utils/microCeilings';
import { definedMicros } from '@/utils/nutrientUnits';
import { prompts } from '@/utils/promptText';
import { nutritionRules } from '@/utils/rules/nutrition';

import {
  isCloudDialect,
  type MealSchemaDialect,
  optionalSchemaProperty,
} from './structuredDialect';

const { massToleranceShare: MASS_TOLERANCE_SHARE, massSlackG: MASS_SLACK_G } =
  nutritionRules.mealPlausibility;

const { maxPer100g: MAX_PER_100G } = nutritionRules.nutrientEstimates;

export function printedMicroSchemaProperties(dialect: MealSchemaDialect): {
  properties: Record<string, object>;
  required: string[];
} {
  if (!isCloudDialect(dialect)) {
    return { properties: {}, required: [] };
  }

  const descriptions = prompts.foodSchemas.printedMicros;

  return {
    properties: Object.fromEntries(
      Object.entries(descriptions).map(([key, description]) => [
        key,
        optionalSchemaProperty(
          dialect,
          'number',
          description,
          prompts.foodSchemas.printedMicroMissing
        ),
      ])
    ),
    required: dialect === 'openai' ? Object.keys(descriptions) : [],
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
        amount <= (microCeilingGrams(key, MAX_PER_100G) ?? Number.POSITIVE_INFINITY)
    )
  );

  return definedMicros({
    ...withinLimits,
    saturatedFat: partOf(micros.saturatedFat, macrosPer100g.fat),
    sugar: partOf(micros.sugar, macrosPer100g.carbs),
  });
}
