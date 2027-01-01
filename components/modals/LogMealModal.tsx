import { Check } from 'lucide-react-native';
import { Button } from 'platework/src/components/Button';
import { type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useMealReview } from '@/hooks/useMealReview';
import type { MealReviewEditState } from '@/hooks/useMealReviewFoods';
import type { TrackedMeal } from '@/services/trackedMealLogging';
import { localCalendarDayDate } from '@/utils/calendarDate';
import type { TrackMealIngredient } from '@/utils/coachNutritionTypes';
import { flushLoadingPaint } from '@/utils/flushLoadingPaint';
import { foodToday } from '@/utils/foodDay';
import { handleError } from '@/utils/handleError';
import type { MealType } from '@/utils/mealTypes';

import { DatePickerModal } from './DatePickerModal';
import { FullScreenModal } from './FullScreenModal';
import { MealReviewBody } from './MealReviewBody';

type LogMealModalProps = {
  onClose: () => void;
  ingredients: TrackMealIngredient[];
  mealName?: string;
  initialMealType?: MealType;
  initialDate?: Date;
  initialTime?: Date;
  reviewEdit?: MealReviewEditState;
  notice?: ReactNode;
  onSubmit: (meal: TrackedMeal) => void | Promise<void>;
};

export function LogMealModal({
  onClose,
  ingredients,
  mealName,
  initialMealType,
  initialDate,
  initialTime,
  reviewEdit,
  notice,
  onSubmit,
}: LogMealModalProps) {
  const { t } = useTranslation();
  const review = useMealReview({
    ingredients,
    mealName,
    initialMealType,
    initialTime,
    reviewEdit,
  });
  const [date, setDate] = useState<Date>(() => localCalendarDayDate(initialDate ?? foodToday()));
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [isLogging, setIsLogging] = useState(false);

  const logsOneFood = review.single && review.single.source !== 'savedMeal';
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
      handleError(error, 'LogMealModal.logMeal', {
        snackbarMessage: t('food.externalLog.review.logError'),
      });
    } finally {
      setIsLogging(false);
    }
  };

  const isBusy = isLogging || review.isReplacing;

  return (
    <FullScreenModal
      visible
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
        today={foodToday()}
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
