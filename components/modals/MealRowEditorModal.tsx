import { useTranslation } from 'react-i18next';

import type Meal from '@/database/models/Meal';
import type { MealRowEditorState } from '@/hooks/useMealReviewFoods';
import { resolvePickedFoodDraft, useGuardedPick } from '@/hooks/usePickedFoodReplacement';
import type { UnifiedFoodResult } from '@/hooks/useUnifiedFoodSearch';
import { savedRow } from '@/services/savedItemMatch';
import { FOOD_NAME_MAX, GRAMS_RANGE } from '@/utils/aiFoodLog/contract';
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
  const runPick = useGuardedPick();

  const replaceWithFood = (draft: IngredientDraft<ReviewOrigin>, pick: UnifiedFoodResult) =>
    runPick('MealRowEditorModal.replaceWithFood', () =>
      resolvePickedFoodDraft(
        { ...target.row, grams: draft.grams, mealId: undefined },
        pick,
        t(SOURCE_LABELS.yours.labelKey),
        (foodId) => ({ foodId })
      )
    );

  const replaceWithMeal = (draft: IngredientDraft<ReviewOrigin>, meal: Meal) =>
    runPick('MealRowEditorModal.replaceWithMeal', async () => {
      const row = await savedRow({ kind: 'meal', id: meal.id }, draft.grams, target.row.item);
      if (!row) {
        return { ok: false, reason: 'mealUnusable' };
      }

      return {
        ok: true,
        value: {
          name: row.name,
          grams: row.grams,
          nutritionPer100g: basisFromTracked(row),
          origin: { mealId: meal.id },
          sourceLabel: t(SOURCE_LABELS.savedMeal.labelKey),
        },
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
