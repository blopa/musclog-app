import { Check } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/theme/Button';
import { useDiscardGuard } from '@/hooks/useDiscardGuard';
import { useMealReview } from '@/hooks/useMealReview';
import { useMealReviewEdit } from '@/hooks/useMealReviewEdit';
import { NestedModalScope, useCloseAfterNestedModals } from '@/hooks/useNestedModalGuard';
import { clockTime } from '@/utils/calendarDate';
import type { FoodDayMeal } from '@/utils/foodDayReview';

import { DiscardChangesModal } from './DiscardChangesModal';
import { FullScreenModal } from './FullScreenModal';
import { MealReviewBody } from './MealReviewBody';

export type EditedMeal = Pick<FoodDayMeal, 'mealType' | 'ingredients' | 'changedRows'> & {
  time: Date;
};

type EditMealModalProps = {
  meal: FoodDayMeal;
  time: Date;
  onClose: () => void;
  onApply: (edited: EditedMeal) => void;
};

export function EditMealModal({ meal, time, onClose, onApply }: EditMealModalProps) {
  const { t } = useTranslation();
  const reviewEdit = useMealReviewEdit(meal.ingredients, meal.changedRows);
  const review = useMealReview({
    ingredients: meal.ingredients,
    mealName: meal.mealName,
    initialMealType: meal.mealType,
    initialTime: time,
    reviewEdit,
  });
  const isDirty =
    review.hasFoodEdits ||
    review.mealType !== meal.mealType ||
    clockTime(review.time) !== clockTime(time);
  const nested = useCloseAfterNestedModals(onClose);
  const guard = useDiscardGuard({ visible: true, isDirty, onDiscard: nested.closeAfterNested });

  const apply = () => {
    if (isDirty) {
      onApply({
        mealType: review.mealType,
        time: review.time,
        ingredients: review.reviewedIngredients(),
        changedRows: review.changedRows,
      });
    }

    onClose();
  };

  return (
    <FullScreenModal
      visible
      onClose={guard.requestClose}
      title={t('food.dayReview.editMeal')}
      footer={
        <Button
          label={t('food.dayReview.done')}
          variant="gradientCta"
          size="md"
          width="full"
          icon={Check}
          onPress={apply}
          loading={review.isReplacing}
          disabled={review.isReplacing || !review.hasAmount}
        />
      }
      scrollable
    >
      <MealReviewBody review={review} />
      <NestedModalScope closer={nested}>
        <DiscardChangesModal {...guard.confirmationProps} />
      </NestedModalScope>
    </FullScreenModal>
  );
}
