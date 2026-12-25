import { Repeat } from 'lucide-react-native';
import { type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AiOutputNotice } from '@/components/ai/AiOutputNotice';
import { FoodNutritionSectionCard } from '@/components/cards/FoodNutritionSectionCard';
import { DiaryLogFields } from '@/components/nutrition/DiaryLogFields';
import { FoodAmountInput } from '@/components/nutrition/FoodAmountInput';
import { TextButton } from '@/components/theme/TextButton';
import type { MealReview } from '@/hooks/useMealReview';
import { useSettings } from '@/hooks/useSettings';
import { dishGrams } from '@/utils/mealReviewDishes';

import { DraftIngredientDetailsModal } from './DraftIngredientDetailsModal';
import { FoodSearchModal } from './FoodSearchModal';
import { type MealReviewDish, MealReviewDishList } from './MealReviewDishList';
import { MealReviewFoodList, type MealReviewFoodSource } from './MealReviewFoodList';
import { TimePickerModal } from './TimePickerModal';

const SINGLE_FOOD_SOURCES = {
  savedMeal: { labelKey: 'food.estimateReview.yourMeal' },
  yours: { labelKey: 'food.estimateReview.fromDatabase' },
  savedEstimate: { labelKey: 'food.estimateReview.savedEstimate' },
  estimate: { labelKey: 'food.estimateReview.newFood' },
} as const satisfies Record<MealReviewFoodSource, { labelKey: string }>;

type MealReviewBodyProps = {
  review: MealReview;
  notice?: ReactNode;
  disabled?: boolean;
  date?: Date;
  onPressDate?: () => void;
};

function MealAmountInput({ review }: { review: MealReview }) {
  const { singleFood, singleIngredient, singleFoodRecord, portionGrams } = review;

  return singleFood && singleIngredient ? (
    <FoodAmountInput
      foodName={singleFood.name}
      basis="per_100g"
      food={singleFoodRecord}
      value={{ amount: portionGrams, ...singleIngredient.volume }}
      foodGramsPerMl={singleFoodRecord?.gramsPerMl}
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

function dishCards({ dishes, foods, rows, mealName }: MealReview): MealReviewDish[] {
  return dishes.map(({ positions, tag }) => {
    const ingredients = positions.map((position) => rows[position]);
    const [first] = ingredients;
    const single = ingredients.length === 1;

    return {
      positions,
      canChange: single || tag !== undefined,
      ingredients,
      name: single ? first.name : (tag?.name ?? mealName),
      grams: dishGrams(foods, positions),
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
  const { intuitiveEatingMode } = useSettings();
  const [showTimePicker, setShowTimePicker] = useState(false);
  const { rows, dishes, singleFood, hasDishCards, changing, details } = review;
  const isBusy = disabled || review.isReplacing;
  const changeableDish =
    !singleFood && dishes.length === 1 && dishes[0].tag !== undefined ? dishes[0] : undefined;

  let category: string = t('meals.customMeal');
  if (singleFood) {
    category = singleFood.source ? t(SINGLE_FOOD_SOURCES[singleFood.source].labelKey) : '';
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
          intuitiveMode={intuitiveEatingMode}
          ingredients={singleFood ? undefined : rows}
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
            intuitiveMode={intuitiveEatingMode}
            disabled={isBusy}
            onChange={review.startChange}
            onEdit={review.startRowEdit}
            onGrams={review.setGrams}
          />
        ) : (
          <MealReviewFoodList
            foods={rows}
            intuitiveMode={intuitiveEatingMode}
            disabled={isBusy}
            onEdit={review.startRowEdit}
            showTitle={!singleFood}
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
      {details ? <DraftIngredientDetailsModal {...details} /> : null}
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
