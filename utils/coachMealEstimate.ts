import { DEFAULT_LANG } from '@/lang/lang';

import { OnDeviceUnavailableError, rethrowUserFacingAiError } from './aiErrors';
import { recordProviderFailure, runWithFailover, withFailover } from './aiFailover';
import { reportAiEvent } from './aiTelemetry';
import { THINKING_PIPELINE, type ThinkingLevel, thinkingLevelRank } from './aiThinkingLevel';
import {
  type CoachAIConfig,
  foundationFoodsFor,
  mealSchemaDialect,
  prepareMealImages,
  reportAiError,
  schemaOfFunction,
  thinkingLevelFor,
  type TrackMealResponse,
} from './coachAI';
import { estimateMealFromPhotoOnDevice } from './coachMealPhotoOnDevice';
import { trackMealThinking } from './coachMealSampling';
import { generateMealStructured, refineTrackedMeals, reportMealProgress } from './coachMealSteps';
import type { MealEstimateProgressListener } from './mealEstimateProgress';
import { MAX_MEAL_IMAGES, type MealImage, toMealImage, toMealImages } from './mealImages';
import { getMultiPhotoMealNote } from './mealPassPrompts';
import { formatMealPhotoContext, type MealPhotoContext } from './mealPhotoContext';
import { getMealAnalysisPrompt, getTrackMealFunctions, withCustomPrompts } from './prompts';

type MealEstimateRequest = {
  text: string;
  photos: readonly MealImage[];
  minLevel?: ThinkingLevel;
};

async function estimateMeal(
  config: CoachAIConfig,
  { text, photos, minLevel }: MealEstimateRequest,
  onProgress?: MealEstimateProgressListener
): Promise<TrackMealResponse | null> {
  try {
    reportMealProgress(
      onProgress,
      photos.length > 0
        ? { step: 'reading', photo: true, photoCount: photos.length }
        : { step: 'reading', photo: false }
    );
    const images = await prepareMealImages(config, photos);
    const stored = await thinkingLevelFor(config);
    const level =
      minLevel && thinkingLevelRank(minLevel) > thinkingLevelRank(stored) ? minLevel : stored;
    let estimate: TrackMealResponse | null;
    if (THINKING_PIPELINE[level].verifiedMeal) {
      const lead = images.length > 1 ? 'Analyze these meal photos.' : 'Analyze this meal photo.';

      estimate = await trackMealThinking(
        config,
        level,
        images.length > 0 ? [lead, text].filter(Boolean).join('\n') : text,
        images,
        onProgress
      );
    } else {
      estimate = await estimateInOneRequest(config, text, images, onProgress);
    }

    if (!estimate?.meals?.some((meal) => meal.ingredients?.length > 0)) {
      reportAiEvent('ai-meal-estimate-empty', {
        provider: config.provider,
        operation: 'estimateMeal',
      });
    }

    return estimate;
  } catch (error) {
    rethrowUserFacingAiError(error);
    reportAiError(error, 'coachAI.estimateMeal');

    return null;
  }
}

async function estimateInOneRequest(
  config: CoachAIConfig,
  text: string,
  images: readonly MealImage[],
  onProgress?: MealEstimateProgressListener
): Promise<TrackMealResponse | null> {
  const foundation = await foundationFoodsFor(config, 'estimate');
  const systemPrompt = await withCustomPrompts(
    await getMealAnalysisPrompt(foundation, config.language ?? DEFAULT_LANG)
  );
  const schema = schemaOfFunction(
    getTrackMealFunctions(foundation !== null, mealSchemaDialect(config))
  );

  const parsed = await generateMealStructured<TrackMealResponse>(config, {
    systemPrompt,
    text,
    images,
    schema,
    schemaName: 'trackMeal',
  });

  return parsed ? await refineTrackedMeals(config, parsed, onProgress, foundation) : null;
}

async function trackMealJob(
  config: CoachAIConfig,
  userMessage: string,
  base64Image?: string,
  onProgress?: MealEstimateProgressListener
): Promise<TrackMealResponse | null> {
  if (config.provider === 'on-device' && base64Image) {
    return estimateNutritionFromPhotoJob(
      config,
      base64Image,
      { description: userMessage, tags: [] },
      onProgress
    );
  }

  return estimateMeal(
    config,
    { text: userMessage, photos: base64Image ? [toMealImage(base64Image)] : [] },
    onProgress
  );
}

export function trackMeal(
  config: CoachAIConfig,
  userMessage: string,
  base64Image?: string,
  onProgress?: MealEstimateProgressListener
): Promise<TrackMealResponse | null> {
  return runWithFailover(
    config,
    (active) => trackMealJob(active, userMessage, base64Image, onProgress),
    base64Image ? { vision: true } : {}
  );
}

async function trackMealFromVoiceJob(
  config: CoachAIConfig,
  transcript: string,
  onProgress?: MealEstimateProgressListener
): Promise<TrackMealResponse | null> {
  return estimateMeal(config, { text: transcript, photos: [], minLevel: 'medium' }, onProgress);
}

export const trackMealFromVoice = withFailover(trackMealFromVoiceJob);

async function estimateNutritionFromPhotoJob(
  config: CoachAIConfig,
  photos: string | readonly string[],
  context?: MealPhotoContext | null,
  onProgress?: MealEstimateProgressListener
): Promise<TrackMealResponse | null> {
  const images = toMealImages(photos).slice(0, MAX_MEAL_IMAGES);
  if (images.length === 0) {
    return null;
  }

  if (config.provider === 'on-device') {
    if (config.engine !== 'gguf') {
      const error = new OnDeviceUnavailableError('photosUnsupported');
      recordProviderFailure(config, error, false);
      throw error;
    }

    if (!config.vision) {
      const error = new OnDeviceUnavailableError('photosNotInstalled');
      recordProviderFailure(config, error, false);
      throw error;
    }

    return estimateMealFromPhotoOnDevice(config, images, context, onProgress);
  }

  return estimateMeal(
    config,
    {
      text: [getMultiPhotoMealNote(images.length), formatMealPhotoContext(context)]
        .filter(Boolean)
        .join('\n'),
      photos: images,
    },
    onProgress
  );
}

export const estimateNutritionFromPhoto = withFailover(estimateNutritionFromPhotoJob, {
  vision: true,
});
