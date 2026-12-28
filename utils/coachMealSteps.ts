import { NutritionService } from '@/database/services/NutritionService';
import { SettingsService } from '@/database/services/SettingsService';
import { DEFAULT_LANG } from '@/lang/lang';
import {
  getEstimateMissingIngredientsFunctions,
  getRecipeExtractionFunctions,
} from '@/utils/aiToolSchemas';
import type {
  MissingIngredientMacrosResponse,
  RecipeExtractionResponse,
  RecipeIngredient,
  TrackedMeal,
  TrackMealIngredient,
  TrackMealResponse,
} from '@/utils/coachNutritionTypes';

import type { AiTask } from './aiEffort';
import { AiCancelledError } from './aiErrors';
import { runSamples } from './aiPasses';
import { reportAiEvent } from './aiTelemetry';
import { extractionSamples } from './aiThinkingLevel';
import {
  type CoachAIConfig,
  type FollowUp,
  foundationFoodsFor,
  generateStructured,
  generateWithImagesStructured,
  mealSchemaDialect,
  reportAiError,
  schemaOfFunction,
  thinkingLevelFor,
} from './coachAI';
import { matchIngredientsToKnownFoods, withRememberedFoods } from './coachMealFoods';
import { alignEstimates } from './foodName';
import { resolveFoundationRefs, resolveFoundationRefsInMeals } from './foundationFoodList';
import type { MealEstimateProgressListener } from './mealEstimateProgress';
import type { MealImage } from './mealImages';
import {
  formatMealObservation,
  type MealObservation,
  parseMealObservation,
} from './mealObservation';
import {
  getMealObservationFunctions,
  getMealObservationPrompt,
  getMealReviewFunctions,
  getMealReviewPrompt,
} from './mealPassPrompts';
import {
  estimateProblems,
  hasDatabaseNumbers,
  ingredientMacroProblems,
  reconcileIngredientMacros,
} from './mealPlausibility';
import { applyMealReview, type MealReview } from './mealReview';
import {
  getOnDeviceFiberFunctions,
  getOnDeviceFiberPrompt,
  getOnDeviceLabelFunctions,
  getOnDeviceLabelPrompt,
  getOnDeviceLabelUserMessage,
} from './onDeviceLabelPrompts';
import {
  fromLabelPer100g,
  isFiberTracked,
  medianLabel,
  type OnDeviceEstimatedIngredient,
  type OnDeviceLabel,
  withLabelFiber,
} from './onDeviceMacros';
import {
  type FoundationFoodsPrompt,
  getMissingIngredientsMacrosPrompt,
  getRecipeExtractionPrompt,
  withCustomPrompts,
} from './prompts';
import { wrapUserContent } from './promptSanitizer';
import { providerPolicyFor } from './providerPolicy';

export async function generateMealStructured<T>(
  config: CoachAIConfig,
  job: {
    systemPrompt: string;
    text: string;
    images: readonly MealImage[];
    schema: object;
    schemaName: string;
    task?: AiTask;
    followUp?: FollowUp;
  }
): Promise<T | null> {
  const { systemPrompt, text, images, schema, schemaName, followUp } = job;
  const task = job.task ?? 'extraction';

  if (images.length > 0) {
    return generateWithImagesStructured<T>(config, {
      systemPrompt,
      images,
      schema,
      schemaName,
      userMessageSuffix: text,
      task,
      prepared: true,
      followUp,
    });
  }

  return generateStructured<T>(config, {
    systemPrompt,
    userMessage: wrapUserContent(text),
    schema,
    schemaName,
    task,
    followUp,
  });
}

export async function extractRecipe(
  config: CoachAIConfig,
  userMessage: string,
  images: readonly MealImage[] = [],
  observation?: MealObservation
): Promise<RecipeExtractionResponse | null> {
  const lang = config.language ?? DEFAULT_LANG;
  const foundation = await foundationFoodsFor(config, 'recipe');
  const systemPrompt = await withCustomPrompts(await getRecipeExtractionPrompt(foundation, lang));
  const fns = getRecipeExtractionFunctions(foundation !== null, mealSchemaDialect(config));
  const schema = schemaOfFunction(fns);
  const followUp = observation ? { instruction: formatMealObservation(observation) } : undefined;

  const recipe = await generateMealStructured<RecipeExtractionResponse>(config, {
    systemPrompt,
    text: userMessage,
    images,
    schema,
    schemaName: 'extractRecipe',
    followUp,
  });

  return recipe ? resolveFoundationRefsInMeals(recipe, foundation) : null;
}

export async function observeMeal(
  config: CoachAIConfig,
  userMessage: string,
  images: readonly MealImage[] = []
): Promise<MealObservation | null> {
  const systemPrompt = getMealObservationPrompt(config.language ?? DEFAULT_LANG);
  const schema = schemaOfFunction(getMealObservationFunctions());

  const raw = await generateMealStructured<unknown>(config, {
    systemPrompt,
    text: userMessage,
    images,
    schema,
    schemaName: 'observeMeal',
  });
  const look = parseMealObservation(raw);
  if (raw != null && look === null) {
    reportAiEvent('ai-meal-look-unusable', { provider: config.provider, operation: 'observeMeal' });
  }

  return look;
}

export async function estimateMissingIngredients(
  config: CoachAIConfig,
  newIngredients: RecipeIngredient[],
  knownIngredients: TrackMealIngredient[],
  mealName: string
): Promise<MissingIngredientMacrosResponse | null> {
  if (providerPolicyFor(config).estimatesFoodsFromLabels) {
    return estimateMissingIngredientsOnDevice(config, newIngredients);
  }

  const systemPrompt = getMissingIngredientsMacrosPrompt(
    mealName,
    knownIngredients,
    newIngredients
  );
  const fns = getEstimateMissingIngredientsFunctions();
  const schema = schemaOfFunction(fns);

  return generateStructured<MissingIngredientMacrosResponse>(config, {
    systemPrompt,
    userMessage: `Estimate macros for the missing ingredients in "${mealName}".`,
    schema,
    schemaName: 'estimateMissingIngredients',
  });
}

async function estimateMissingIngredientsOnDevice(
  config: CoachAIConfig,
  newIngredients: RecipeIngredient[]
): Promise<MissingIngredientMacrosResponse | null> {
  const names = newIngredients.map(({ name }) => name);
  const labelFns = getOnDeviceLabelFunctions();

  const askForLabels = () =>
    generateStructured<{ foods: OnDeviceLabel[] }>(config, {
      systemPrompt: getOnDeviceLabelPrompt(names),
      userMessage: getOnDeviceLabelUserMessage(),
      schema: schemaOfFunction(labelFns),
      schemaName: 'estimateMissingIngredients',
    });
  const readings = extractionSamples(await thinkingLevelFor(config));
  const replies = await runSamples(config, readings, askForLabels, {
    onDroppedFailure: (error) => reportAiError(error, 'coachAI.onDeviceLabelReading'),
  });
  if (replies.length === 0) {
    return null;
  }

  const answers = replies.map((reply) => alignEstimates(newIngredients, reply.foods ?? []));
  const computed = newIngredients.flatMap((target, index) => {
    const label = medianLabel(answers.flatMap((reply) => reply[index] ?? []));

    return label ? [fromLabelPer100g({ ...label, name: target.name }, target.grams)] : [];
  });
  if (computed.length === 0) {
    return { ingredients: [] };
  }

  const withFiber = isFiberTracked(await SettingsService.getNutritionDisplay())
    ? await bestEffort(
        'coachAI.estimateOnDeviceFiber',
        () => addOnDeviceFiber(config, computed),
        () => computed
      )
    : computed;

  return { ingredients: withFiber };
}

async function addOnDeviceFiber(
  config: CoachAIConfig,
  computed: OnDeviceEstimatedIngredient[]
): Promise<OnDeviceEstimatedIngredient[]> {
  const fiberFns = getOnDeviceFiberFunctions();
  const reply = await generateStructured<{ foods: { name: string; fiber: number }[] }>(config, {
    systemPrompt: getOnDeviceFiberPrompt(computed.map(({ name }) => name)),
    userMessage: getOnDeviceLabelUserMessage(),
    schema: schemaOfFunction(fiberFns),
    schemaName: 'estimateFiber',
  });
  const answers = alignEstimates(computed, reply?.foods ?? []);

  return computed.map((ingredient, index) => {
    const answer = answers[index];

    return answer ? withLabelFiber(ingredient, answer.fiber) : ingredient;
  });
}

export function reportMealProgress(
  listener: MealEstimateProgressListener | undefined,
  progress: Parameters<MealEstimateProgressListener>[0]
): void {
  try {
    listener?.(progress);
  } catch {}
}

export async function bestEffort<T>(
  context: string,
  run: () => Promise<T>,
  fallback: () => T
): Promise<T> {
  try {
    return await run();
  } catch (error) {
    if (error instanceof AiCancelledError) {
      throw error;
    }

    reportAiError(error, context);

    return fallback();
  }
}

function numberless(ingredient: { name: string; grams: number }): TrackMealIngredient {
  return {
    name: ingredient.name,
    grams: ingredient.grams,
    kcal: 0,
    protein: 0,
    carbs: 0,
    fat: 0,
    fiber: 0,
  };
}

function hasNoNumbers(ingredient: TrackMealIngredient): boolean {
  return !(
    ingredient.kcal > 0 ||
    ingredient.protein > 0 ||
    ingredient.carbs > 0 ||
    ingredient.fat > 0
  );
}

function withEstimatedMacros(
  target: TrackMealIngredient,
  estimate: TrackMealIngredient
): TrackMealIngredient {
  return {
    ...target,
    kcal: estimate.kcal,
    protein: estimate.protein,
    carbs: estimate.carbs,
    fat: estimate.fat,
    fiber: estimate.fiber,
  };
}

async function estimateIngredients(
  config: CoachAIConfig,
  mealName: string,
  asked: { name: string; grams: number }[],
  known: TrackMealIngredient[]
): Promise<(TrackMealIngredient | null)[]> {
  const estimates =
    (await estimateMissingIngredients(config, asked, known, mealName))?.ingredients ?? [];

  return alignEstimates(asked, estimates).map((found, index) =>
    found ? withEstimatedMacros(numberless(asked[index]), found) : null
  );
}

async function reestimateSubset(
  config: CoachAIConfig,
  mealName: string,
  ingredients: TrackMealIngredient[],
  subset: TrackMealIngredient[],
  context: string,
  merge: (
    ingredient: TrackMealIngredient,
    estimate: TrackMealIngredient | null
  ) => TrackMealIngredient
): Promise<TrackMealIngredient[]> {
  const estimates = await bestEffort(
    context,
    () =>
      estimateIngredients(
        config,
        mealName,
        subset.map(({ name, grams }) => ({ name, grams })),
        ingredients.filter((ingredient) => ingredient.foodId)
      ),
    () => subset.map(() => null)
  );

  return ingredients.map((ingredient) => {
    const index = subset.indexOf(ingredient);

    return index < 0 ? ingredient : merge(ingredient, estimates[index]);
  });
}

type RecheckedIngredients = {
  ingredients: TrackMealIngredient[];
  rechecked: boolean;
};

async function recheckImplausibleIngredients(
  config: CoachAIConfig,
  mealName: string,
  ingredients: TrackMealIngredient[],
  onProgress?: MealEstimateProgressListener
): Promise<RecheckedIngredients> {
  const suspects = ingredients.filter((ingredient) => estimateProblems(ingredient).length > 0);
  if (suspects.length === 0) {
    return { ingredients, rechecked: false };
  }

  reportMealProgress(onProgress, { step: 'rechecking', count: suspects.length });

  return {
    rechecked: true,
    ingredients: await reestimateSubset(
      config,
      mealName,
      ingredients,
      suspects,
      'coachAI.recheckImplausibleIngredients',
      (ingredient, estimate) => {
        const better = estimate ? withEstimatedMacros(ingredient, estimate) : ingredient;

        return reconcileIngredientMacros(
          ingredientMacroProblems(better).length < ingredientMacroProblems(ingredient).length
            ? better
            : ingredient
        );
      }
    ),
  };
}

async function fillUnnumberedClaimedIngredients(
  config: CoachAIConfig,
  mealName: string,
  ingredients: TrackMealIngredient[],
  claimedFoodId: readonly boolean[],
  onProgress?: MealEstimateProgressListener
): Promise<TrackMealIngredient[]> {
  const unnumbered = ingredients.filter(
    (ingredient, index) =>
      claimedFoodId[index] && !hasDatabaseNumbers(ingredient) && hasNoNumbers(ingredient)
  );
  if (unnumbered.length === 0) {
    return ingredients;
  }

  reportMealProgress(onProgress, {
    step: 'estimating',
    count: unnumbered.length,
    matched: ingredients.filter((ingredient) => ingredient.foodId).length,
  });

  return reestimateSubset(
    config,
    mealName,
    ingredients,
    unnumbered,
    'coachAI.refineTrackedMeals',
    (ingredient, estimate) => (estimate ? withEstimatedMacros(ingredient, estimate) : ingredient)
  );
}

export async function finalizeMealIngredients(
  config: CoachAIConfig,
  mealName: string,
  rawIngredients: TrackMealIngredient[],
  onProgress?: MealEstimateProgressListener,
  claimedFoodId?: readonly boolean[]
): Promise<TrackMealIngredient[]> {
  let ingredients = await NutritionService.normalizeAiMealIngredients(rawIngredients);

  if (claimedFoodId) {
    ingredients = await fillUnnumberedClaimedIngredients(
      config,
      mealName,
      ingredients,
      claimedFoodId,
      onProgress
    );
  }

  return (await recheckImplausibleIngredients(config, mealName, ingredients, onProgress))
    .ingredients;
}

async function withKnownFoodNumbers(
  config: CoachAIConfig,
  ingredients: TrackMealIngredient[]
): Promise<TrackMealIngredient[]> {
  if (!providerPolicyFor(config).usesFoodTable) {
    return ingredients;
  }

  const unlinked = ingredients.filter((ingredient) => !ingredient.foodId);
  const { rows } = await matchIngredientsToKnownFoods(
    config,
    unlinked,
    unlinked.map(() => undefined)
  );
  const found = new Map(unlinked.map((ingredient, index) => [ingredient, rows[index]]));

  return ingredients.map((ingredient) => ({ ...ingredient, ...found.get(ingredient) }));
}

export async function refineTrackedMeals(
  config: CoachAIConfig,
  response: TrackMealResponse,
  onProgress?: MealEstimateProgressListener,
  foundation: FoundationFoodsPrompt | null = null
): Promise<TrackMealResponse> {
  const meals: TrackedMeal[] = [];

  for (const meal of response.meals ?? []) {
    const original = meal.ingredients ?? [];
    const claimedFoodId = original.map((ingredient) => Boolean(ingredient.foodId));

    meals.push({
      ...meal,
      ingredients: await finalizeMealIngredients(
        config,
        meal.mealName ?? meal.mealType,
        await withKnownFoodNumbers(
          config,
          await withRememberedFoods(resolveFoundationRefs(original, foundation))
        ),
        onProgress,
        claimedFoodId
      ),
    });
  }

  return { ...response, meals };
}

async function completeMealIngredients(
  config: CoachAIConfig,
  mealName: string,
  ingredients: readonly RecipeIngredient[],
  onProgress?: MealEstimateProgressListener
): Promise<RecheckedIngredients> {
  const preferred = await withRememberedFoods(ingredients);
  const claimedSource = preferred.filter((ingredient) => ingredient.foodId);
  const claimedStubs: TrackMealIngredient[] = claimedSource.map((ingredient) => ({
    ...numberless(ingredient),
    foodId: ingredient.foodId,
  }));
  const normalizedClaimed = await NutritionService.normalizeAiMealIngredients(claimedStubs);
  const claimed = normalizedClaimed.filter((ingredient) => ingredient.foodId);
  const unconfirmed = claimedSource.filter((_, index) => !normalizedClaimed[index]?.foodId);
  const unclaimed = [...preferred.filter((ingredient) => !ingredient.foodId), ...unconfirmed];
  const byName = await matchIngredientsToKnownFoods(
    config,
    unclaimed,
    unclaimed.map(() => undefined)
  );
  const matched = [...claimed, ...byName.matched];
  if (byName.unmatched.length === 0) {
    return { ingredients: matched, rechecked: false };
  }

  reportMealProgress(onProgress, {
    step: 'estimating',
    count: byName.unmatched.length,
    matched: matched.filter((ingredient) => ingredient.foodId).length,
  });
  const targets = byName.unmatched;
  const estimates = await estimateIngredients(config, mealName, targets, matched);
  const missing = estimates.flatMap((estimate, index) => (estimate ? [] : [index]));
  if (missing.length > 0) {
    reportMealProgress(onProgress, { step: 'rechecking', count: missing.length });
    const again = await bestEffort(
      'coachAI.completeMealIngredients',
      () =>
        estimateIngredients(
          config,
          mealName,
          missing.map((index) => targets[index]),
          matched
        ),
      () => missing.map(() => null)
    );
    missing.forEach((index, position) => {
      estimates[index] = again[position];
    });
  }

  return {
    ingredients: [
      ...matched,
      ...estimates.map((estimate, index) => estimate ?? numberless(targets[index])),
    ],
    rechecked: missing.length > 0,
  };
}

export async function completeAndCheckMealIngredients(
  config: CoachAIConfig,
  mealName: string,
  ingredients: readonly RecipeIngredient[],
  onProgress?: MealEstimateProgressListener
): Promise<RecheckedIngredients> {
  const completed = await completeMealIngredients(config, mealName, ingredients, onProgress);
  const checked = await recheckImplausibleIngredients(
    config,
    mealName,
    completed.ingredients,
    onProgress
  );

  return {
    ingredients: checked.ingredients,
    rechecked: completed.rechecked || checked.rechecked,
  };
}

export type VerifiedMeal = { response: TrackMealResponse; rechecked: boolean };

export async function trackMealVerified(
  config: CoachAIConfig,
  userMessage: string,
  images: readonly MealImage[] = [],
  onProgress?: MealEstimateProgressListener,
  observation?: MealObservation
): Promise<VerifiedMeal | null> {
  const recipeResponse = await extractRecipe(config, userMessage, images, observation);
  if (!recipeResponse?.meals?.length) {
    return null;
  }

  let rechecked = false;
  const meals: TrackedMeal[] = [];
  for (const meal of recipeResponse.meals) {
    const completed = await completeAndCheckMealIngredients(
      config,
      meal.mealName ?? meal.mealType,
      meal.ingredients,
      onProgress
    );

    rechecked ||= completed.rechecked;
    meals.push({
      mealType: meal.mealType,
      mealName: meal.mealName,
      ingredients: completed.ingredients,
    });
  }

  return { response: { meals }, rechecked };
}

export function countMealProblems(response: TrackMealResponse): number {
  return response.meals.reduce(
    (total, meal) =>
      total +
      meal.ingredients.reduce((sum, ingredient) => sum + estimateProblems(ingredient).length, 0),
    0
  );
}

async function requestMealReview(
  config: CoachAIConfig,
  meal: TrackedMeal,
  userMessage: string,
  images: readonly MealImage[] = []
): Promise<MealReview | null> {
  const systemPrompt = getMealReviewPrompt(meal, config.language ?? DEFAULT_LANG);
  const schema = schemaOfFunction(getMealReviewFunctions(mealSchemaDialect(config)));

  return generateMealStructured<MealReview>(config, {
    systemPrompt,
    text: userMessage,
    images,
    schema,
    schemaName: 'reviewMealEstimate',
  });
}

export async function reviewTrackedMeal(
  config: CoachAIConfig,
  meal: TrackedMeal,
  userMessage: string,
  images: readonly MealImage[] = [],
  onProgress?: MealEstimateProgressListener
): Promise<TrackedMeal> {
  const review = await requestMealReview(config, meal, userMessage, images);
  const { meal: corrected, added } = applyMealReview(meal, review);
  if (added.length === 0) {
    return corrected;
  }

  const mealName = corrected.mealName ?? corrected.mealType;
  const { matched: knownFoods, unmatched: toEstimate } = await matchIngredientsToKnownFoods(
    config,
    added
  );
  const estimated =
    toEstimate.length > 0
      ? await estimateIngredients(config, mealName, toEstimate, [
          ...corrected.ingredients.filter((ingredient) => ingredient.foodId),
          ...knownFoods,
        ])
      : [];
  const additions = [
    ...knownFoods,
    ...estimated.flatMap((estimate) => (estimate ? [estimate] : [])),
  ];
  if (additions.length === 0) {
    return corrected;
  }

  return {
    ...corrected,
    ingredients: await finalizeMealIngredients(
      config,
      mealName,
      [...corrected.ingredients, ...additions],
      onProgress
    ),
  };
}
