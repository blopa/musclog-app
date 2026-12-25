import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';

import { useSnackbar } from '@/context/SnackbarContext';
import type { UnifiedFoodResult } from '@/hooks/useUnifiedFoodSearch';
import { ingredientFromPickedFood, REFUSED_PICKS } from '@/services/pickedFoodIngredient';
import type { TrackMealIngredient } from '@/utils/coachAI';
import { handleError } from '@/utils/handleError';
import type { IngredientDraft } from '@/utils/ingredientDraft';
import { basisFromTracked } from '@/utils/trackedIngredientDraft';

export type PickedRefusalReason = keyof typeof REFUSED_PICKS;

export type PickedResolution<T> =
  { ok: true; value: T } | { ok: false; reason: PickedRefusalReason };

/** Wraps a picked-food or picked-meal lookup with standard refusal and error snackbar handling. */
export function useGuardedPick() {
  const { t } = useTranslation();
  const { showSnackbar } = useSnackbar();

  return useCallback(
    async <T>(scope: string, resolve: () => Promise<PickedResolution<T>>): Promise<T | null> => {
      try {
        const result = await resolve();
        if (!result.ok) {
          showSnackbar('error', t(REFUSED_PICKS[result.reason]));

          return null;
        }

        return result.value;
      } catch (error) {
        handleError(error, scope, { showSnackbar: false });
        showSnackbar('error', t('food.estimateReview.replaceFailed'));

        return null;
      }
    },
    [showSnackbar, t]
  );
}

/** Resolves a picked unified food into an IngredientDraft including micronutrients. */
export async function resolvePickedFoodDraft<Origin>(
  base: TrackMealIngredient,
  pick: UnifiedFoodResult,
  sourceLabel: string,
  originOf: (foodId: string | undefined) => Origin
): Promise<PickedResolution<IngredientDraft<Origin>>> {
  const result = await ingredientFromPickedFood(base, pick);
  if (!result.ok) {
    return result;
  }

  return {
    ok: true,
    value: {
      name: pick.name || result.ingredient.name,
      grams: base.grams,
      nutritionPer100g: basisFromTracked(result.ingredient),
      microsPer100g: result.microsPer100g,
      origin: originOf(result.ingredient.foodId),
      sourceLabel,
    },
  };
}
