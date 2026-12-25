import { useTranslation } from 'react-i18next';

import { useSnackbar } from '@/context/SnackbarContext';
import type Meal from '@/database/models/Meal';
import type { MealRowEditorState } from '@/hooks/useMealReviewFoods';
import type { UnifiedFoodResult } from '@/hooks/useUnifiedFoodSearch';
import { ingredientFromPickedFood, REFUSED_PICKS } from '@/services/pickedFoodIngredient';
import { savedRow } from '@/services/savedItemMatch';
import { FOOD_NAME_MAX, GRAMS_RANGE } from '@/utils/aiFoodLog/contract';
import { handleError } from '@/utils/handleError';
import type { IngredientDraft } from '@/utils/ingredientDraft';
import {
  basisFromTracked,
  draftFromTracked,
  type ReviewOrigin,
} from '@/utils/trackedIngredientDraft';

import { DraftIngredientDetailsModal } from './DraftIngredientDetailsModal';
import { SOURCE_LABELS } from './MealReviewFoodList';

const originFoodId = (origin: ReviewOrigin) => origin.foodId;

export function MealRowEditorModal({
  target,
  mealType,
  onClose,
  onApply,
  onRemove,
}: MealRowEditorState) {
  const { t } = useTranslation();
  const { showSnackbar } = useSnackbar();

  const guardedDraft = async (
    scope: string,
    resolve: () => Promise<IngredientDraft<ReviewOrigin> | string>
  ): Promise<IngredientDraft<ReviewOrigin> | null> => {
    try {
      const result = await resolve();
      if (typeof result === 'string') {
        showSnackbar('error', t(result));

        return null;
      }

      return result;
    } catch (error) {
      handleError(error, scope, { showSnackbar: false });
      showSnackbar('error', t('food.estimateReview.replaceFailed'));

      return null;
    }
  };

  const replaceWithFood = (draft: IngredientDraft<ReviewOrigin>, pick: UnifiedFoodResult) =>
    guardedDraft('MealRowEditorModal.replaceWithFood', async () => {
      const result = await ingredientFromPickedFood(
        { ...target.row, grams: draft.grams, mealId: undefined },
        pick
      );
      if (!result.ok) {
        return REFUSED_PICKS[result.reason];
      }

      return {
        name: pick.name || result.ingredient.name,
        grams: draft.grams,
        nutritionPer100g: basisFromTracked(result.ingredient),
        origin: { foodId: result.ingredient.foodId },
        sourceLabel: t(SOURCE_LABELS.yours.labelKey),
      };
    });

  const replaceWithMeal = (draft: IngredientDraft<ReviewOrigin>, meal: Meal) =>
    guardedDraft('MealRowEditorModal.replaceWithMeal', async () => {
      const row = await savedRow({ kind: 'meal', id: meal.id }, draft.grams, target.row.item);
      if (!row) {
        return REFUSED_PICKS.mealUnusable;
      }

      return {
        name: row.name,
        grams: row.grams,
        nutritionPer100g: basisFromTracked(row),
        origin: { mealId: meal.id },
        sourceLabel: t(SOURCE_LABELS.savedMeal.labelKey),
      };
    });

  return (
    // eslint-disable-next-line local/require-sub-modal-cleanup -- this modal is mounted only while a row is edited, so nothing outlives its host
    <DraftIngredientDetailsModal<ReviewOrigin>
      initial={draftFromTracked(
        target.row,
        target.name,
        target.source ? t(SOURCE_LABELS[target.source].labelKey) : ''
      )}
      onClose={onClose}
      onApply={onApply}
      onRemove={onRemove}
      onReplace={replaceWithFood}
      onReplaceMeal={target.canReplaceWithMeal ? replaceWithMeal : undefined}
      gramsRange={GRAMS_RANGE}
      maxNameLength={FOOD_NAME_MAX}
      mealType={mealType}
      searchQuery={target.query}
      getLocalFoodId={originFoodId}
    />
  );
}
