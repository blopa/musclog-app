import type { TrackMealResponse } from '@/utils/coachNutritionTypes';

import { AiCancelledError } from './aiErrors';
import { runSamples } from './aiPasses';
import { reportAiEvent } from './aiTelemetry';
import { extractionSamples } from './aiThinkingLevel';
import {
  type CoachAIConfig,
  repairStructuredWithModel,
  reportAiError,
  requestStructuredOnce,
  type StructuredRequest,
  thinkingLevelFor,
} from './coachAI';
import { savedMealRowsFor } from './coachMealItems';
import { bestEffort, completeAndCheckMealIngredients, reportMealProgress } from './coachMealSteps';
import { defaultTrackedMealType } from './defaultMealType';
import {
  type IdentifiedFood,
  LOCAL_FOOD_IDENTIFY_SCHEMA,
  LOCAL_PHOTO_RETRY_TEMPERATURE,
  localFoodIdentifyPrompt,
  mergeFoodsAcrossPhotos,
  parseIdentifiedFoods,
  photoMealName,
  voteIdentifiedFoods,
} from './localFoodPhoto';
import { checkStructuredShape, type StructuredResult } from './localReplyShape';
import type { MealEstimateProgressListener } from './mealEstimateProgress';
import type { MealImage } from './mealImages';
import { formatMealPhotoContext, type MealPhotoContext } from './mealPhotoContext';
import { sanitizeUserInput } from './promptSanitizer';
import { prompts, promptText } from './promptText';

const OPERATION = 'estimateNutritionFromPhoto';

export async function estimateMealFromPhotoOnDevice(
  config: CoachAIConfig,
  rawImages: readonly MealImage[],
  context?: MealPhotoContext | null,
  onProgress?: MealEstimateProgressListener,
  matchSaved?: boolean
): Promise<TrackMealResponse | null> {
  reportMealProgress(onProgress, { step: 'reading', photo: true, photoCount: rawImages.length });
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { prepareOnDeviceImage }: typeof import('@/utils/aiImage') = require('@/utils/aiImage');
  // The engine takes one image per request, so every photo is prepared (and later read) alone.
  const images: MealImage[] = [];
  for (const raw of rawImages) {
    images.push(await prepareOnDeviceImage(raw.base64, raw.mimeType));
  }

  const systemPrompt = localFoodIdentifyPrompt();
  const formattedContext = formatMealPhotoContext(context);
  const details = formattedContext ? sanitizeUserInput(formattedContext) : '';
  const userMessage = details
    ? `${prompts.mealPhoto.onDevice.question}\n${promptText(prompts.mealPhoto.onDevice.notes, { details })}`
    : prompts.mealPhoto.onDevice.question;

  const readPhoto = async (
    image: MealImage,
    temperature?: number
  ): Promise<StructuredResult<unknown>> => {
    const request: StructuredRequest = {
      operation: OPERATION,
      schemaName: 'identifyFoods',
      systemPrompt,
      history: [],
      userMessage,
      images: [image],
      buildSchema: () => LOCAL_FOOD_IDENTIFY_SCHEMA,
      temperature,
    };

    return checkStructuredShape(
      await requestStructuredOnce<unknown>(config, request, LOCAL_FOOD_IDENTIFY_SCHEMA),
      LOCAL_FOOD_IDENTIFY_SCHEMA,
      OPERATION
    );
  };

  const identifyFoods = async (
    image: MealImage,
    firstTemperature?: number
  ): Promise<IdentifiedFood[]> => {
    let parsed = await readPhoto(image, firstTemperature);
    if (parsed.kind !== 'ok') {
      const first = parsed;
      parsed = await readPhoto(image, LOCAL_PHOTO_RETRY_TEMPERATURE);

      const broken = [parsed, first]
        .map((attempt) => (attempt.kind === 'malformed' ? attempt.raw : ''))
        .find((text) => text.trim() !== '');
      if (parsed.kind !== 'ok' && broken) {
        const repaired = await repairStructuredWithModel<unknown>(
          config,
          OPERATION,
          broken,
          LOCAL_FOOD_IDENTIFY_SCHEMA
        );
        if (repaired?.kind === 'ok') {
          parsed = repaired;
        }
      }
    }

    if (parsed.kind !== 'ok') {
      reportAiEvent('ai-structured-reply-unusable', {
        provider: 'on-device',
        operation: OPERATION,
        engine: config.engine,
      });

      return [];
    }

    return parseIdentifiedFoods(parsed.value);
  };

  const readings = extractionSamples(await thinkingLevelFor(config));
  const identifyPhoto = async (image: MealImage): Promise<IdentifiedFood[]> =>
    voteIdentifiedFoods(
      await runSamples(
        config,
        readings,
        async (index) => {
          const found = await identifyFoods(
            image,
            index === 0 ? undefined : LOCAL_PHOTO_RETRY_TEMPERATURE
          );

          return found.length > 0 ? found : null;
        },
        { onDroppedFailure: (error) => reportAiError(error, 'coachAI.onDevicePhotoReading') }
      )
    );

  const perPhoto: IdentifiedFood[][] = [];
  const failures: unknown[] = [];
  for (const [index, image] of images.entries()) {
    if (images.length > 1) {
      reportMealProgress(onProgress, {
        step: 'identifying',
        index: index + 1,
        count: images.length,
      });
    }

    try {
      perPhoto.push(await identifyPhoto(image));
    } catch (error) {
      if (error instanceof AiCancelledError || images.length === 1) {
        throw error;
      }

      failures.push(error);
    }
  }

  if (perPhoto.length === 0 && failures.length > 0) {
    throw failures[0];
  }

  for (const error of failures) {
    reportAiError(error, 'coachAI.estimateNutritionFromPhoto');
  }

  const foods = mergeFoodsAcrossPhotos(perPhoto);
  if (foods.length === 0) {
    return null;
  }

  const saved = matchSaved
    ? await bestEffort(
        'coachAI.matchSavedMeals',
        () => savedMealRowsFor(foods),
        () => ({ rows: [], rest: foods })
      )
    : { rows: [], rest: foods };
  const mealType = defaultTrackedMealType();
  const savedMeals =
    saved.rows.length > 0
      ? [
          {
            mealType,
            mealName: saved.rows.map((row) => row.name).join(', '),
            ingredients: saved.rows,
          },
        ]
      : [];
  if (saved.rest.length === 0) {
    return { meals: savedMeals };
  }

  const mealName = photoMealName(saved.rest.map((food) => food.name)) ?? '';
  const checked = await completeAndCheckMealIngredients(
    config,
    mealName,
    saved.rest.map(({ name, grams, englishName }) => ({ name, grams, englishName })),
    onProgress
  );

  return {
    meals: [
      {
        mealType,
        ...(mealName ? { mealName } : {}),
        ingredients: checked.ingredients,
      },
      ...savedMeals,
    ],
  };
}
