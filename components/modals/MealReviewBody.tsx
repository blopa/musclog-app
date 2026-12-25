import { Repeat } from 'lucide-react-native';
import { type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AiOutputNotice } from '@/components/ai/AiOutputNotice';
import { FoodNutritionSectionCard } from '@/components/cards/FoodNutritionSectionCard';
import { DiaryLogFields } from '@/components/nutrition/DiaryLogFields';
import { FoodAmountInput } from '@/components/nutrition/FoodAmountInput';
import { TextButton } from '@/components/theme/TextButton';
import type { MealReviewController } from '@/hooks/useMealReview';
import type { MealReviewFoodSource } from '@/hooks/useMealReviewFoods';
import { dishGrams } from '@/utils/mealReviewDishes';

import { FoodSearchModal } from './FoodSearchModal';
import { type MealReviewDish, MealReviewDishList } from './MealReviewDishList';
import { MealReviewFoodList } from './MealReviewFoodList';
import { MealRowEditorModal } from './MealRowEditorModal';
import { TimePickerModal } from './TimePickerModal';

const SINGLE_FOOD_SOURCES = {
  savedMeal: { labelKey: 'food.estimateReview.yourMeal' },
  yours: { labelKey: 'food.estimateReview.fromDatabase' },
  savedEstimate: { labelKey: 'food.estimateReview.savedEstimate' },
  estimate: { labelKey: 'food.estimateReview.newFood' },
} as const satisfies Record<MealReviewFoodSource, { labelKey: string }>;

type MealReviewBodyProps = {
  review: MealReviewController;
  notice?: ReactNode;
  disabled?: boolean;
  date?: Date;
  onPressDate?: () => void;
};

function MealAmountInput({ review }: { review: MealReviewController }) {
  const { single, portionGrams } = review;

  return single ? (
    <FoodAmountInput
      foodName={single.name}
      basis="per_100g"
      food={single.record}
      value={{ amount: portionGrams, ...single.volume }}
      foodGramsPerMl={single.record?.gramsPerMl}
      onChange={review.setSingleFoodAmount}
      showUnitSelector
      allowVolume
      framed
    />
  ) : (
    <FoodAmountInput
      basis="per_100g"
      value={{ amount: portionGrams }}
      onChange={(next) => review.setPortionGrams(next.amount)}
      allowVolume={false}
      framed
    />
  );
}

function dishCards({ dishes, rows, mealName }: MealReviewController): MealReviewDish[] {
  return dishes.map(({ positions, tag }) => {
    const ingredients = positions.map((position) => rows[position]);
    const [first] = ingredients;
    const single = ingredients.length === 1;

    return {
      positions,
      canChange: single || tag !== undefined,
      ingredients,
      name: single ? first.name : (tag?.name ?? mealName),
      grams: dishGrams(rows, positions),
      kcal: ingredients.reduce((total, ingredient) => total + ingredient.kcal, 0),
      source: single ? first.source : null,
    };
  });
}

export function MealReviewBody({
  review,
  notice,
  disabled = false,
  date,
  onPressDate,
}: MealReviewBodyProps) {
  const { t } = useTranslation();
  const [showTimePicker, setShowTimePicker] = useState(false);
  const { rows, dishes, single, hasDishCards, changing, editor } = review;
  const isBusy = disabled || review.isReplacing;
  const changeableDish =
    !single && dishes.length === 1 && dishes[0].tag !== undefined ? dishes[0] : undefined;

  let category: string = t('meals.customMeal');
  if (single) {
    category = single.source ? t(SINGLE_FOOD_SOURCES[single.source].labelKey) : '';
  }

  return (
    <>
      <View className="mb-6 mt-6 gap-6 px-4">
        {notice}
        <FoodNutritionSectionCard
          food={{ name: review.mealName, category, ...review.totals }}
          canEdit={false}
          mode="meal"
          nutritionalData={{ fiber: 0, saturatedFat: 0, sodium: 0 }}
          servingSize={1}
          servingBasis="per_serving"
          isLoadingDetails={false}
          ingredients={single ? undefined : rows}
        />

        <AiOutputNotice kind="estimate" />

        {changeableDish ? (
          <TextButton
            label={t('food.estimateReview.changeDish')}
            align="center"
            icon={Repeat}
            disabled={isBusy}
            onPress={() => review.startChange(changeableDish.positions)}
          />
        ) : null}

        {hasDishCards ? (
          <MealReviewDishList
            dishes={dishCards(review)}
            disabled={isBusy}
            onChange={review.startChange}
            onEdit={review.startEdit}
            onGrams={review.setGrams}
          />
        ) : (
          <MealReviewFoodList
            foods={rows}
            disabled={isBusy}
            onEdit={review.startEdit}
            showTitle={!single}
          />
        )}

        <DiaryLogFields
          amount={hasDishCards ? undefined : <MealAmountInput review={review} />}
          mealType={review.mealType}
          onMealTypeChange={review.setMealType}
          date={date}
          onPressDate={onPressDate}
          time={review.time}
          onPressTime={() => setShowTimePicker(true)}
          pickerVariant="default"
        />
      </View>

      <TimePickerModal
        visible={showTimePicker}
        onClose={() => setShowTimePicker(false)}
        selectedTime={review.time}
        title={t('timePicker.selectTime')}
        onTimeSelect={review.setTime}
      />
      {editor ? <MealRowEditorModal {...editor} /> : null}
      {changing ? (
        <FoodSearchModal
          visible
          onClose={review.cancelChange}
          initialQuery={changing.name}
          mealType={review.mealType}
          onFoodPicked={(food) => void review.replace({ food })}
          onMealPicked={changing.isWholeDish ? (meal) => void review.replace({ meal }) : undefined}
        />
      ) : null}
    </>
  );
}
