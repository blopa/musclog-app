import type { TFunction } from 'i18next';

import { SETTINGS } from '@/constants/settingDefinitions';
import type {
  MealPlanPayload,
  TrackMealPayload,
  WorkoutPlanPayload,
} from '@/database/models/ChatMessage';
import { NutritionService } from '@/database/services/NutritionService';
import { SettingsService } from '@/database/services/SettingsService';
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
import { prepareMealPlan, summarizeMealPlanMeal } from '@/utils/nutritionAI';
import { prompts, promptText } from '@/utils/promptText';
import { prepareWorkoutPlan } from '@/utils/workoutAI';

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

  const draft = await prepareMealPlan(mealPlan);
  if (draft.meals.length === 0) {
    return { ok: false, failure: 'mealPlan' };
  }

  const payload: MealPlanPayload = {
    type: 'mealPlan',
    mealIds: [],
    count: draft.meals.length,
    meals: draft.meals.map((meal, index) => summarizeMealPlanMeal(String(index), meal)),
    draft,
  };

  return {
    ok: true,
    reply: {
      msg4User: t('coach.success.mealPlanReady', {
        count: draft.meals.length,
        description: draft.description,
      }),
      sumMsg: prompts.history.unseenTurns.mealPlanSummary,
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

  const { planName, description, templates } = await prepareWorkoutPlan(workoutPlan);
  if (templates.length === 0) {
    return { ok: false, failure: 'workoutPlan' };
  }

  const payload: WorkoutPlanPayload = {
    type: 'workoutPlan',
    templateIds: [],
    count: templates.length,
    planName,
    draft: workoutPlan,
  };

  return {
    ok: true,
    reply: {
      msg4User: t('coach.success.workoutPlanReady', {
        count: templates.length,
        description,
        planName,
      }),
      sumMsg: prompts.history.unseenTurns.workoutPlanSummary,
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

  const intuitive = await SettingsService.get(SETTINGS.intuitiveEatingMode);
  const summary = {
    count: meals.length,
    meals: meals.map((meal) => meal.mealType).join(', '),
  };

  return {
    ok: true,
    reply: {
      msg4User: intuitive
        ? t('coach.success.trackMealReadyNoTotals', summary)
        : t('coach.success.trackMealReady', {
            ...summary,
            calories: formatEnergy(totalCalories),
          }),
      sumMsg: intuitive
        ? promptText(prompts.history.unseenTurns.mealsAnalyzed, { count: meals.length })
        : promptText(prompts.history.unseenTurns.mealsAnalyzedWithTotal, {
            count: meals.length,
            calories: totalCalories,
          }),
    },
    payloadJson: JSON.stringify(payload),
  };
}
