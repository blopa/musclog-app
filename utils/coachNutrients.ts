import type { MicrosData } from '@/database/models/Food';
import { nutritionRules } from '@/utils/rules/nutrition';

import {
  type CoachAIConfig,
  generateStructured,
  mealSchemaDialect,
  reportAiError,
} from './coachAI';
import { alignEstimates } from './foodName';
import {
  type FoodToEstimate,
  getNutrientEstimatePrompt,
  getNutrientEstimateSchema,
  getNutrientEstimateUserMessage,
  getSmallModelNutrientPrompt,
  type NutrientReply,
  readNutrientEstimate,
  sameFoodKey,
  SMALL_MODEL_NUTRIENT_KEYS,
} from './nutrientEstimate';
import { providerPolicyFor } from './providerPolicy';

const { foodsPerRequest, smallModelFoodsPerRequest } = nutritionRules.nutrientEstimates;

export const canEstimateNutrients = (config: CoachAIConfig): boolean =>
  !providerPolicyFor(config).cannotEstimateNutrients;

async function askForNutrients(
  config: CoachAIConfig,
  foods: readonly FoodToEstimate[]
): Promise<(MicrosData | undefined)[]> {
  const fromNames = providerPolicyFor(config).estimatesNutrientsFromNames;
  const reply = await generateStructured<NutrientReply>(config, {
    systemPrompt: fromNames
      ? getSmallModelNutrientPrompt(foods.map(({ name }) => name))
      : getNutrientEstimatePrompt(foods),
    userMessage: getNutrientEstimateUserMessage(),
    schema: getNutrientEstimateSchema(
      mealSchemaDialect(config),
      fromNames ? SMALL_MODEL_NUTRIENT_KEYS : undefined
    ),
    schemaName: 'estimateNutrients',
  });
  const named = (reply?.foods ?? []).filter((food) => typeof food?.name === 'string');

  return alignEstimates(foods, named).map((answer, index) =>
    answer ? readNutrientEstimate(answer, foods[index]) : undefined
  );
}

export async function estimateNutrients(
  config: CoachAIConfig,
  foods: readonly FoodToEstimate[]
): Promise<(MicrosData | undefined)[]> {
  if (!canEstimateNutrients(config)) {
    return foods.map(() => undefined);
  }

  const silent: CoachAIConfig = { ...config, background: true, failover: undefined };
  const distinct = [...new Map(foods.map((food) => [sameFoodKey(food), food])).entries()];
  const batchSize = providerPolicyFor(config).runsSamplesSequentially
    ? smallModelFoodsPerRequest
    : foodsPerRequest;
  const answers = new Map<string, MicrosData | undefined>();

  try {
    for (let start = 0; start < distinct.length; start += batchSize) {
      const batch = distinct.slice(start, start + batchSize);
      const micros = await askForNutrients(
        silent,
        batch.map(([, food]) => food)
      );
      batch.forEach(([key], index) => answers.set(key, micros[index]));
    }
  } catch (error) {
    reportAiError(error, 'coachAI.estimateNutrients');
  }

  return foods.map((food) => answers.get(sameFoodKey(food)));
}
