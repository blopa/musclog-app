import type { MicrosData } from '@/database/models/Food';
import { CORE_MICRO_KEYS } from '@/utils/dietQuality/targets';
import type { CoreMicroKey } from '@/utils/dietQuality/types';
import {
  definedMicros,
  MICRO_DISPLAY_UNIT,
  microToGrams,
  type MicroUnit,
  statedNonNegativeNumber,
} from '@/utils/nutrientUnits';
import { nutritionRules } from '@/utils/rules/nutrition';

import { plausibleMicrosPer100g } from './aiMicros';
import { normalizeFoodName } from './foodName';
import { englishPrompts, prompts, promptText } from './promptText';
import type { MealSchemaDialect } from './structuredDialect';

export type FoodToEstimate = {
  name: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
};

export type EstimatedNutrientKey = 'saturatedFat' | 'sugar' | 'sodium' | CoreMicroKey;

export const ESTIMATED_NUTRIENT_KEYS = Object.keys(
  englishPrompts.nutrients.labels
) as EstimatedNutrientKey[];

const WIRE_SUFFIX: Record<MicroUnit, string> = { g: 'G', mg: 'Mg', mcg: 'Mcg' };

export const nutrientWireKey = (key: EstimatedNutrientKey): string =>
  `${key}${WIRE_SUFFIX[MICRO_DISPLAY_UNIT[key]]}`;

export const NUTRIENT_WIRE_KEYS = ESTIMATED_NUTRIENT_KEYS.map(nutrientWireKey);

export const describeNutrient = (key: EstimatedNutrientKey): string => {
  const labels: Record<EstimatedNutrientKey, string> = prompts.nutrients.labels;
  const unitNames: Record<MicroUnit, string> = prompts.nutrients.units;

  return promptText(prompts.nutrients.amountOf, {
    unit: unitNames[MICRO_DISPLAY_UNIT[key]],
    nutrient: labels[key],
  });
};

export function readStatedNutrients(reply: Record<string, unknown>): MicrosData | undefined {
  return definedMicros(
    Object.fromEntries(
      ESTIMATED_NUTRIENT_KEYS.map((key) => {
        const amount = statedNonNegativeNumber(reply[nutrientWireKey(key)]);

        return [key, amount === undefined ? undefined : microToGrams(key, amount)];
      })
    )
  );
}

export type NutrientReply = { foods: ({ name: string } & Record<string, unknown>)[] };

const round1 = (value: number): number => Math.round(value * 10) / 10;

const foodForPrompt = ({ name, calories, protein, carbs, fat, fiber }: FoodToEstimate) => ({
  name,
  kcal: Math.round(calories),
  protein: round1(protein),
  carbs: round1(carbs),
  fat: round1(fat),
  fiber: round1(fiber),
});

export function getNutrientEstimatePrompt(foods: readonly FoodToEstimate[]): string {
  return promptText(prompts.nutrients.estimate, {
    foods: JSON.stringify(foods.map(foodForPrompt)),
  });
}

export const getNutrientEstimateUserMessage = (): string => prompts.nutrients.userMessage;

export function getNutrientEstimateSchema(dialect: MealSchemaDialect): object {
  const keys = ESTIMATED_NUTRIENT_KEYS;
  const wireKeys = keys.map(nutrientWireKey);

  return {
    type: 'object',
    properties: {
      foods: {
        type: 'array',
        ...(dialect === 'gguf' ? { minItems: 1 } : {}),
        items: {
          type: 'object',
          properties: {
            name: { type: 'string', description: prompts.nutrients.nameAsGiven },
            ...Object.fromEntries(
              keys.map((key) => [
                nutrientWireKey(key),
                {
                  type: 'number',
                  description: promptText(prompts.nutrients.perHundredGrams, {
                    nutrient: describeNutrient(key),
                  }),
                },
              ])
            ),
          },
          required: ['name', ...(dialect === 'optional' ? [] : wireKeys)],
        },
      },
    },
    required: ['foods'],
  };
}

export function readNutrientEstimate(
  reply: Record<string, unknown>,
  food: Pick<FoodToEstimate, 'carbs' | 'fat'>
): MicrosData | undefined {
  const stated = readStatedNutrients(reply);
  const statesNoNutrient = CORE_MICRO_KEYS.every((key) => !stated?.[key]);

  return stated && !statesNoNutrient ? plausibleMicrosPer100g(stated, food) : undefined;
}

export function lacksNutrients(micros: MicrosData | undefined): boolean {
  const known = ESTIMATED_NUTRIENT_KEYS.filter((key) => micros?.[key] !== undefined).length;

  return known / ESTIMATED_NUTRIENT_KEYS.length < nutritionRules.nutrientEstimates.minKnownShare;
}

export function withEstimatedNutrients(
  stated: MicrosData | undefined,
  estimated: MicrosData
): MicrosData {
  return { ...estimated, ...definedMicros(stated ?? {}) };
}

export const sameFoodKey = ({ name, calories, fat, carbs }: FoodToEstimate): string =>
  [normalizeFoodName(name), Math.round(calories), Math.round(fat), Math.round(carbs)].join('|');
