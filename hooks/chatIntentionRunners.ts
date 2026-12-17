import type { TFunction } from 'i18next';

import type {
  MealPlanPayload,
  TrackMealPayload,
  WorkoutPlanPayload,
} from '@/database/models/ChatMessage';
import { NutritionService } from '@/database/services/NutritionService';
import { resolveMealPlanMacroTargets } from '@/services/mealPlanTargets';
import { type ChatHistoryEntry, type CoachAIConfig, type CoachResponse } from '@/utils/coachAI';
import { generateMealPlan, generateWorkoutPlan } from '@/utils/coachFeatures';
import { trackMeal } from '@/utils/coachMealEstimate';
import { saveBase64ImageToFile } from '@/utils/file';
import { handleError } from '@/utils/handleError';
import {
  type MealEstimateProgressLine,
  mealEstimateProgressLine,
} from '@/utils/mealEstimateProgress';
import { processMealPlanResponse } from '@/utils/nutritionAI';
import { processWorkoutPlanResponse } from '@/utils/workoutAI';

export type IntentionRun =
  | { ok: true; reply: CoachResponse; payloadJson: string }
  | { ok: false; failure: IntentionFailure };

export type IntentionFailure = 'mealPlan' | 'workoutPlan' | 'trackMeal';

export type PlanConversation = readonly ChatHistoryEntry[];

type Context = 'nutrition' | 'exercise' | 'general';

export async function runMealPlanIntention(
  aiConfig: CoachAIConfig,
  conversation: PlanConversation,
  context: Context,
  t: TFunction
): Promise<IntentionRun> {
  const mealPlan = await generateMealPlan(
    aiConfig,
    [...conversation],
    await resolveMealPlanMacroTargets(),
    context
  );
  if (!mealPlan) {
    return { ok: false, failure: 'mealPlan' };
  }

  const processed = await processMealPlanResponse(mealPlan);
  const payload: MealPlanPayload = {
    type: 'mealPlan',
    mealIds: processed.mealIds,
    count: processed.mealIds.length,
    meals: processed.meals,
  };

  return {
    ok: true,
    reply: {
      msg4User: t('coach.success.mealPlanGenerated', {
        count: processed.mealIds.length,
        description: processed.description,
      }),
      sumMsg: 'Generated meal plan',
    },
    payloadJson: JSON.stringify(payload),
  };
}

export async function runWorkoutPlanIntention(
  aiConfig: CoachAIConfig,
  conversation: PlanConversation,
  context: Context,
  t: TFunction
): Promise<IntentionRun> {
  const workoutPlan = await generateWorkoutPlan(aiConfig, [...conversation], context);
  if (!workoutPlan) {
    return { ok: false, failure: 'workoutPlan' };
  }

  const processed = await processWorkoutPlanResponse(workoutPlan);
  const payload: WorkoutPlanPayload = {
    type: 'workoutPlan',
    templateIds: processed.templateIds,
    count: processed.templateIds.length,
    planId: processed.planId ?? undefined,
    planName: processed.planName,
  };

  return {
    ok: true,
    reply: {
      msg4User: t('coach.success.workoutPlanGeneratedWithName', {
        count: processed.templateIds.length,
        description: processed.description,
        planName: processed.planName,
      }),
      sumMsg: 'Generated workout plan',
    },
    payloadJson: JSON.stringify(payload),
  };
}

export async function runTrackMealIntention(
  aiConfig: CoachAIConfig,
  text: string,
  base64Image: string | undefined,
  onProgress: (line: MealEstimateProgressLine | null) => void,
  formatEnergy: (kcal: number) => string,
  t: TFunction
): Promise<IntentionRun> {
  const result = await trackMeal(
    aiConfig,
    text,
    base64Image,
    (progress) => onProgress(mealEstimateProgressLine(progress)),
    { matchSaved: true }
  );
  if (!result || result.meals.length === 0) {
    return { ok: false, failure: 'trackMeal' };
  }

  const meals = await Promise.all(
    result.meals.map(async (meal) => ({
      ...meal,
      ingredients: await NutritionService.normalizeAiMealIngredients(meal.ingredients),
    }))
  );
  const totalCalories = Math.round(
    meals.flatMap((meal) => meal.ingredients).reduce((total, item) => total + item.kcal, 0)
  );
  const mealImageUri = base64Image
    ? await saveBase64ImageToFile(base64Image).catch((error: unknown) => {
        handleError(error, 'chatIntentionRunners.saveMealPhoto', { showSnackbar: false });

        return undefined;
      })
    : undefined;
  const payload: TrackMealPayload = {
    type: 'trackMeal',
    meals: meals.map((meal) => ({ ...meal, was_tracked: false })),
    ...(mealImageUri ? { mealImageUri } : {}),
  };

  return {
    ok: true,
    reply: {
      msg4User: t('coach.success.trackMealReady', {
        count: meals.length,
        meals: meals.map((meal) => meal.mealType).join(', '),
        calories: formatEnergy(totalCalories),
      }),
      sumMsg: `Analyzed ${meals.length} meal(s) (${totalCalories} kcal total)`,
    },
    payloadJson: JSON.stringify(payload),
  };
}
