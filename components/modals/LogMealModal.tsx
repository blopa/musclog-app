import { Check } from 'lucide-react-native';
import { type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/theme/Button';
import { useKeyedState } from '@/hooks/useKeyedState';
import { type MealReviewOwnedEdit, useMealReview } from '@/hooks/useMealReview';
import { useSubModalVisibility } from '@/hooks/useSubModalVisibility';
import type { TrackedMeal } from '@/services/trackedMealLogging';
import { localCalendarDayDate } from '@/utils/calendarDate';
import type { TrackMealIngredient } from '@/utils/coachAI';
import { flushLoadingPaint } from '@/utils/flushLoadingPaint';
import type { MealType } from '@/utils/mealTypes';

import { DatePickerModal } from './DatePickerModal';
import { FullScreenModal } from './FullScreenModal';
import { MealReviewBody } from './MealReviewBody';

type LogMealModalProps = {
  visible: boolean;
  onClose: () => void;
  ingredients: TrackMealIngredient[];
  mealName?: string;
  initialMealType?: MealType;
  initialDate?: Date;
  initialTime?: Date;
  owned?: MealReviewOwnedEdit;
  notice?: ReactNode;
  onSubmit: (meal: TrackedMeal) => void | Promise<void>;
};

export function LogMealModal({
  visible,
  onClose,
  ingredients,
  mealName,
  initialMealType,
  initialDate,
  initialTime,
  owned,
  notice,
  onSubmit,
}: LogMealModalProps) {
  const { t } = useTranslation();
  const review = useMealReview({
    visible,
    ingredients,
    mealName,
    initialMealType,
    initialTime,
    owned,
  });
  const [date, setDate] = useKeyedState<Date>(
    (previous) =>
      previous === undefined || visible
        ? localCalendarDayDate(initialDate ?? new Date())
        : previous.value,
    [visible, initialDate]
  );
  const [showDatePicker, setShowDatePicker] = useSubModalVisibility(visible);
  const [isLogging, setIsLogging] = useState(false);

  const logsOneFood = review.singleFood && review.singleFood.source !== 'savedMeal';
  const heading = logsOneFood ? t('food.estimateReview.logFood') : t('meals.logMeal');

  const logMeal = async () => {
    setIsLogging(true);
    await flushLoadingPaint();

    try {
      await onSubmit({
        date,
        consumedTime: review.time,
        mealType: review.mealType,
        mealName: review.mealName,
        ingredients: review.reviewedIngredients(),
        changedRows: review.changedRows,
      });
      onClose();
    } catch (error) {
      console.error('[LogMealModal] logging failed:', error);
    } finally {
      setIsLogging(false);
    }
  };

  const isBusy = isLogging || review.isReplacing;

  return (
    <FullScreenModal
      visible={visible}
      onClose={onClose}
      title={heading}
      footer={
        <Button
          label={heading}
          variant="gradientCta"
          size="md"
          width="full"
          icon={Check}
          onPress={logMeal}
          loading={isBusy}
          disabled={isBusy || !review.hasAmount}
        />
      }
      scrollable
      closable={!isLogging}
    >
      <MealReviewBody
        review={review}
        notice={notice}
        disabled={isLogging}
        date={date}
        onPressDate={() => setShowDatePicker(true)}
      />
      <DatePickerModal
        visible={showDatePicker}
        onClose={() => setShowDatePicker(false)}
        selectedDate={date}
        onDateSelect={(next) => {
          setDate(localCalendarDayDate(next));
          setShowDatePicker(false);
        }}
      />
    </FullScreenModal>
  );
}
