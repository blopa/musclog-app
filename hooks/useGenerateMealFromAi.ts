import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { ConfettiActivity } from '@/context/ConfettiInteractionsContext';
import { useSnackbar } from '@/context/SnackbarContext';
import { FoodService } from '@/database/services/FoodService';
import { MealService } from '@/database/services/MealService';
import { NutritionService } from '@/database/services/NutritionService';
import { useConfettiTrigger } from '@/hooks/useConfettiTrigger';
import { useFormDraft } from '@/hooks/useFormDraft';
import { useSettings } from '@/hooks/useSettings';
import { useSubModalState, useSubModalVisibility } from '@/hooks/useSubModalVisibility';
import i18n from '@/lang/lang';
import AiService from '@/services/AiService';
import { describeAiError } from '@/utils/aiErrors';
import { aiIngredientMacrosPer100g } from '@/utils/carbsConvention';
import { reportAiError } from '@/utils/coachAI';
import { estimateNutritionFromPhoto, trackMeal } from '@/utils/coachMealEstimate';
import { mealPhotoDraftSchema } from '@/utils/drafts/schemas';
import { fromStoredPhotoDraft, toStoredPhotoDraft } from '@/utils/drafts/storedPhotoDraft';
import { copyImageToDocumentDirectory, deleteFoodImage } from '@/utils/file';
import {
  type MealEstimateProgressLine,
  mealEstimateProgressLine,
} from '@/utils/mealEstimateProgress';
import { EMPTY_MEAL_PHOTO_DRAFT, hasDraftInput, type MealPhotoDraft } from '@/utils/mealPhotoDraft';
import { readMealPhotosAsBase64 } from '@/utils/mealPhotoFiles';
import { roundToDecimalPlaces } from '@/utils/roundDecimal';

type UseGenerateMealFromAiOptions = {
  visible: boolean;
  refresh: () => Promise<unknown>;
  closeAddMealSheet: () => void;
};

export function useGenerateMealFromAi({
  visible,
  refresh,
  closeAddMealSheet,
}: UseGenerateMealFromAiOptions) {
  const { t } = useTranslation();
  const { showSnackbar } = useSnackbar();
  const { triggerConfetti } = useConfettiTrigger();
  const { isAiMealPhotoEnabled } = useSettings();
  const [isGenerating, setIsGenerating] = useState(false);
  const [progress, setProgress] = useState<MealEstimateProgressLine | null>(null);
  const [contextVisible, setContextVisible] = useSubModalVisibility(visible);
  const [draft, setDraft] = useSubModalState<MealPhotoDraft>(visible, EMPTY_MEAL_PHOTO_DRAFT);
  const saved = useFormDraft({
    kind: 'generatedMeal',
    schema: mealPhotoDraftSchema,
    visible,
    enabled: true,
    data: hasDraftInput(draft) ? toStoredPhotoDraft(draft) : null,
    onRestore: (stored) => setDraft(fromStoredPhotoDraft(stored)),
  });
  const { complete: completeGeneration, startOver: dropSavedDraft } = saved;

  const startOver = () => {
    dropSavedDraft();
    setDraft(EMPTY_MEAL_PHOTO_DRAFT);
  };

  const progressText = progress
    ? t(progress.key, progress.options ?? {})
    : t('meals.generateAI.generating');

  const openContext = useCallback(() => {
    if (isGenerating) {
      return;
    }

    closeAddMealSheet();
    setTimeout(() => setContextVisible(true), 300);
  }, [closeAddMealSheet, isGenerating, setContextVisible]);

  const applyContext = useCallback(
    async (context: { description: string; tags: string[] }) => {
      const aiConfig = await AiService.getAiConfig();
      if (!aiConfig) {
        showSnackbar('error', t('meals.generateAI.aiNotConfigured'));
        return;
      }

      setIsGenerating(true);
      setProgress(null);
      const photos = isAiMealPhotoEnabled ? draft.photos : [];
      try {
        const userContent = [
          context.description.trim(),
          context.tags.length > 0
            ? `${i18n.t('meals.generateAI.preferencesLabel')}: ${context.tags.join(', ')}`
            : '',
        ]
          .filter(Boolean)
          .join('. ');

        const onProgress = (line: Parameters<typeof mealEstimateProgressLine>[0]) =>
          setProgress(mealEstimateProgressLine(line));
        const result =
          photos.length > 0
            ? await estimateNutritionFromPhoto(
                aiConfig,
                await readMealPhotosAsBase64(photos),
                context,
                onProgress
              )
            : await trackMeal(aiConfig, userContent, undefined, onProgress);
        if (!result || result.meals.length === 0) {
          showSnackbar('error', t('meals.generateAI.errorMessage'));
          setContextVisible(photos.length > 0);
          return;
        }

        const allIngredients = result.meals.flatMap((m) => m.ingredients);
        const normalized = await NutritionService.normalizeAiMealIngredients(allIngredients);

        const foodItems = await Promise.all(
          normalized.map(async (ingredient) => {
            if (ingredient.foodId) {
              return { foodId: ingredient.foodId, amount: ingredient.grams };
            }

            const macros = aiIngredientMacrosPer100g(ingredient);
            const food = await FoodService.createCustomFood(ingredient.name, {
              calories: roundToDecimalPlaces(macros.calories),
              protein: roundToDecimalPlaces(macros.protein),
              carbs: roundToDecimalPlaces(macros.carbs),
              fat: roundToDecimalPlaces(macros.fat),
              fiber: roundToDecimalPlaces(macros.fiber),
            });
            return { foodId: food.id, amount: ingredient.grams };
          })
        );

        const mealName =
          context.description.trim() ||
          (photos.length > 0 ? result.meals[0].mealName : undefined) ||
          context.tags.join(', ') ||
          t('meals.customMeal');
        const imageUrl =
          photos.length > 0
            ? await copyImageToDocumentDirectory(photos[0]).catch(() => undefined)
            : undefined;
        try {
          await MealService.createMealFromFoods(
            mealName,
            foodItems,
            context.description.trim(),
            true,
            undefined,
            { imageUrl }
          );
        } catch (error) {
          if (imageUrl) {
            await deleteFoodImage(imageUrl);
          }

          throw error;
        }

        completeGeneration();
        setDraft(EMPTY_MEAL_PHOTO_DRAFT);

        triggerConfetti(ConfettiActivity.FIRST_MEAL_CREATED);
        await refresh();
      } catch (error) {
        reportAiError(error, 'MyMealsModal.handleGenerateMealAIWithContext');
        showSnackbar('error', describeAiError(error, t) ?? t('meals.generateAI.errorMessage'));
        setContextVisible(draft.photos.length > 0);
      } finally {
        setIsGenerating(false);
        setProgress(null);
      }
    },
    [
      completeGeneration,
      draft.photos,
      isAiMealPhotoEnabled,
      refresh,
      setDraft,
      setContextVisible,
      showSnackbar,
      t,
      triggerConfetti,
    ]
  );

  return {
    isGenerating,
    progressText,
    contextVisible,
    closeContext: () => setContextVisible(false),
    openContext,
    applyContext,
    draft,
    setDraft,
    restored: saved.restored,
    startOver,
  };
}
