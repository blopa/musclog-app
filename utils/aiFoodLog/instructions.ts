import { z } from 'zod';

import {
  describeNutrient,
  ESTIMATED_NUTRIENT_KEYS,
  nutrientWireKey,
} from '@/utils/nutrientEstimate';
import { buildOpenLinkSteps } from '@/utils/openLinkInstructions';
import { prompts, promptText } from '@/utils/promptText';

import {
  buildFoodLogDocumentSchema,
  FOOD_LOG_MAJOR,
  FOOD_LOG_MEAL_TYPES,
  FOOD_LOG_SCHEMA_ID,
  GRAMS_RANGE,
  MAX_FOODS,
  MAX_MEALS,
} from './contract';

export const FOOD_LOG_INSTRUCTIONS_REVISION = 4;

export const FOOD_LOG_FILE_NAME = 'musclog-food-log.json';

export type FoundationFoodReference = { id: string; name: string };

export function buildFoodLogJsonSchema({
  withFoodIds,
}: {
  withFoodIds: boolean;
}): Record<string, unknown> {
  const generated = z.toJSONSchema(buildFoodLogDocumentSchema({ withFoodIds }), {
    io: 'input',
  }) as Record<string, unknown>;
  const properties = { ...(generated.properties as Record<string, unknown>) };
  properties.schema = { const: FOOD_LOG_SCHEMA_ID };
  properties.version = { const: FOOD_LOG_MAJOR };

  return {
    ...generated,
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: `https://musclog.app/schemas/food-log/v${FOOD_LOG_MAJOR}.json`,
    title: prompts.foodLogHandoff.schema.title,
    properties,
  };
}

export function buildFoodLogInstructions({
  language,
  foundationFoods = [],
}: {
  language: string;
  foundationFoods?: readonly FoundationFoodReference[];
}): string {
  const withFoodIds = foundationFoods.length > 0;
  const schema = JSON.stringify(buildFoodLogJsonSchema({ withFoodIds }));
  const nutrients = ESTIMATED_NUTRIENT_KEYS.map(
    (key) => `"${nutrientWireKey(key)}" (${describeNutrient(key)})`
  ).join(', ');

  const text = prompts.foodLogHandoff;

  const knownFoods = withFoodIds
    ? [
        promptText(text.knownFoods, {
          foods: JSON.stringify(foundationFoods.map(({ id, name }) => ({ id, name }))),
        }),
      ]
    : [];

  return [
    promptText(text.instructions, {
      revision: FOOD_LOG_INSTRUCTIONS_REVISION,
      schemaId: FOOD_LOG_SCHEMA_ID,
      major: FOOD_LOG_MAJOR,
      language,
      maxMeals: MAX_MEALS,
      maxFoods: MAX_FOODS,
      gramsMin: GRAMS_RANGE[0],
      gramsMax: GRAMS_RANGE[1],
      nutrientCount: ESTIMATED_NUTRIENT_KEYS.length,
      nutrients,
      mealTypes: FOOD_LOG_MEAL_TYPES.join(', '),
    }),
    ...knownFoods,
    promptText(text.confirm, { schemaId: FOOD_LOG_SCHEMA_ID, major: FOOD_LOG_MAJOR }),
    ...buildOpenLinkSteps({
      kind: 'food',
      fileName: FOOD_LOG_FILE_NAME,
      firstStep: 4,
      leaveOutOfLongLink: promptText(text.nutrientFields, {
        nutrientCount: ESTIMATED_NUTRIENT_KEYS.length,
      }),
    }),
    promptText(text.jsonSchema, { jsonSchema: schema }),
  ].join('\n');
}
