import { useTranslation } from 'react-i18next';

import type Meal from '@/database/models/Meal';
import { useGuardedPick } from '@/hooks/useGuardedPick';
import type { MealRowEditorState } from '@/hooks/useMealReviewFoods';
import type { UnifiedFoodResult } from '@/hooks/useUnifiedFoodSearch';
import { pickedDraft } from '@/services/pickedRow';
import { FOOD_NAME_MAX, GRAMS_RANGE } from '@/utils/aiFoodLog/contract';
import type { IngredientDraft } from '@/utils/ingredientDraft';
import { draftFromTracked, type ReviewOrigin } from '@/utils/trackedIngredientDraft';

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
      pickedDraft(
        { food: pick },
        { ...target.row, grams: draft.grams, mealId: undefined },
        t(SOURCE_LABELS.yours.labelKey)
      )
    );

  const replaceWithMeal = (draft: IngredientDraft<ReviewOrigin>, meal: Meal) =>
    runPick('MealRowEditorModal.replaceWithMeal', () =>
      pickedDraft(
        { meal },
        { ...target.row, grams: draft.grams },
        t(SOURCE_LABELS.savedMeal.labelKey)
      )
    );

  return (
    // eslint-disable-next-line local/require-sub-modal-cleanup -- this modal is mounted only while a row is edited, so nothing outlives its host
    <DraftIngredientDetailsModal<ReviewOrigin>
      initial={{
        ...draftFromTracked(
          target.row,
          target.name,
          target.source ? t(SOURCE_LABELS[target.source].labelKey) : ''
        ),
        grams: target.grams,
      }}
      onClose={onClose}
      onApply={onApply}
      onRemove={onRemove}
      onReplace={replaceWithFood}
      onReplaceMeal={target.canReplaceWithMeal ? replaceWithMeal : undefined}
      tableName={target.tableName}
      gramsRange={GRAMS_RANGE}
      maxNameLength={FOOD_NAME_MAX}
      mealType={mealType}
      searchQuery={target.query}
      getLocalFoodId={originFoodId}
    />
  );
}
