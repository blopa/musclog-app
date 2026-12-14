import { Check, Repeat } from 'lucide-react-native';
import { type ReactNode, useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { AiOutputNotice } from '@/components/ai/AiOutputNotice';
import { FoodNutritionSectionCard } from '@/components/cards/FoodNutritionSectionCard';
import { FilterTabs } from '@/components/FilterTabs';
import { ServingSizeSelector } from '@/components/ServingSizeSelector';
import { Button } from '@/components/theme/Button';
import { TextButton } from '@/components/theme/TextButton';
import { useKeyedState } from '@/hooks/useKeyedState';
import { useMealReviewFoods } from '@/hooks/useMealReviewFoods';
import { useSettings } from '@/hooks/useSettings';
import { useSubModalVisibility } from '@/hooks/useSubModalVisibility';
import { useTheme } from '@/hooks/useTheme';
import { localCalendarDayDate } from '@/utils/calendarDate';
import { storedMealCarbs } from '@/utils/carbsConvention';
import type { TrackMealIngredient } from '@/utils/coachAI';
import { flushLoadingPaint } from '@/utils/flushLoadingPaint';
import { mealTypeForHour } from '@/utils/mealTypeForHour';
import { singleFoodOf, trackedMealTotals } from '@/utils/trackedMealTotals';

import { DatePickerInput } from './DatePickerInput';
import { DatePickerModal } from './DatePickerModal';
import { FoodSearchModal } from './FoodSearchModal';
import { FullScreenModal } from './FullScreenModal';
import { MealReviewFoodList, type MealReviewFoodSource } from './MealReviewFoodList';
import { TimePickerInput } from './TimePickerInput';
import { TimePickerModal } from './TimePickerModal';

type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack' | 'other';

type LogMealModalProps = {
  visible: boolean;
  onClose: () => void;
  meal: {
    name: string;
    type: string;
    image?: string;
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
    grams?: number;
  };
  ingredients?: TrackMealIngredient[];
  initialMealType?: MealType;
  initialDate?: Date;
  onLogMeal: (data: LogMealData) => void | Promise<void>;
  initialPortionGrams?: number;
  initialChangedRows?: readonly number[];
  onEdit?: (edit: MealReviewEdit) => void;
  notice?: ReactNode;
};

export type MealReviewEdit = {
  ingredients?: TrackMealIngredient[];
  changedRows?: number[];
  portionGrams?: number;
};

export type LogMealData = {
  date: Date;
  time: Date;
  mealType: MealType;
  portionGrams: number;
  ingredients: TrackMealIngredient[];
};

const SINGLE_FOOD_SOURCES = {
  yours: { labelKey: 'food.estimateReview.fromDatabase' },
  savedEstimate: { labelKey: 'food.estimateReview.savedEstimate' },
  estimate: { labelKey: 'food.estimateReview.newFood' },
} as const satisfies Record<MealReviewFoodSource, { labelKey: string }>;

const MIN_PORTION_G = 1;
const MAX_PORTION_G = 9999;

function clampPortionGrams(g: number): number {
  if (Number.isNaN(g) || !Number.isFinite(g)) {
    return MIN_PORTION_G;
  }

  return Math.min(MAX_PORTION_G, Math.max(MIN_PORTION_G, g));
}

export function LogMealModal({
  visible,
  onClose,
  meal,
  ingredients,
  initialMealType,
  initialDate,
  onLogMeal,
  initialPortionGrams,
  initialChangedRows,
  onEdit,
  notice,
}: LogMealModalProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { intuitiveEatingMode } = useSettings();
  const {
    foods,
    items,
    changingFood,
    isReplacing,
    startChange,
    cancelChange,
    replace,
    rememberChanged,
  } = useMealReviewFoods(ingredients, visible, {
    initialChangedRows,
    onReplaced: (nextFoods, changedRows) => onEdit?.({ ingredients: nextFoods, changedRows }),
  });
  const syncKeyDeps = [visible, initialDate, initialMealType];
  const [selectedDate, setSelectedDate] = useKeyedState<Date>(
    (previous) =>
      previous === undefined || visible
        ? localCalendarDayDate(initialDate ?? new Date())
        : previous.value,
    syncKeyDeps
  );
  const [showDatePicker, setShowDatePicker] = useSubModalVisibility(visible);
  const [selectedTime, setSelectedTime] = useKeyedState<Date>(
    (previous) => (previous === undefined || visible ? new Date() : previous.value),
    syncKeyDeps
  );
  const [showTimePicker, setShowTimePicker] = useSubModalVisibility(visible);
  const [selectedMealType, setSelectedMealType] = useKeyedState<MealType>(
    (previous) =>
      previous === undefined || visible
        ? (initialMealType ?? mealTypeForHour(new Date().getHours()))
        : previous.value,
    syncKeyDeps
  );
  const [isLogging, setIsLogging] = useState(false);

  const referenceGrams = useMemo(() => Math.max(meal.grams ?? 100, 1), [meal.grams]);

  const [portionGrams, setPortionGrams] = useKeyedState<number>(
    (previous) =>
      previous === undefined || visible ? (initialPortionGrams ?? referenceGrams) : previous.value,
    [visible ? referenceGrams : undefined]
  );

  const portionScale = portionGrams / referenceGrams;

  const totals = useMemo(() => (foods.length > 0 ? trackedMealTotals(foods) : meal), [foods, meal]);

  const scaledMeal = {
    calories: totals.calories * portionScale,
    protein: totals.protein * portionScale,
    carbs: totals.carbs * portionScale,
    fat: totals.fat * portionScale,
  };

  const reviewFoods = items.map(({ food, name, source }) => ({
    name,
    kcal: food.kcal * portionScale,
    protein: food.protein * portionScale,
    carbs: storedMealCarbs(food) * portionScale,
    fat: food.fat * portionScale,
    grams: food.grams * portionScale,
    source,
  }));

  const singleFood = singleFoodOf(reviewFoods);
  const heading = singleFood ? t('food.estimateReview.logFood') : t('meals.logMeal');
  let cardCategory = meal.type;
  if (singleFood) {
    cardCategory = singleFood.source ? t(SINGLE_FOOD_SOURCES[singleFood.source].labelKey) : '';
  }

  const handlePortionGramsChange = useCallback(
    (g: number) => {
      const next = clampPortionGrams(g);
      setPortionGrams(next);
      onEdit?.({ portionGrams: next });
    },
    [setPortionGrams, onEdit]
  );

  const handleLogMeal = useCallback(async () => {
    setIsLogging(true);
    await flushLoadingPaint();

    try {
      await onLogMeal({
        date: selectedDate,
        time: selectedTime,
        mealType: selectedMealType,
        portionGrams: clampPortionGrams(portionGrams),
        ingredients: foods,
      });
      await rememberChanged();
      onClose();
    } catch (error) {
      console.error('[LogMealModal] logging failed:', error);
    } finally {
      setIsLogging(false);
    }
  }, [
    foods,
    onClose,
    onLogMeal,
    portionGrams,
    rememberChanged,
    selectedDate,
    selectedMealType,
    selectedTime,
  ]);

  const footer = (
    <Button
      label={heading}
      variant="gradientCta"
      size="md"
      width="full"
      icon={Check}
      onPress={handleLogMeal}
      loading={isLogging || isReplacing}
      disabled={isLogging || isReplacing}
    />
  );

  return (
    <FullScreenModal
      visible={visible}
      onClose={onClose}
      title={heading}
      footer={footer}
      scrollable
      closable={!isLogging}
    >
      <View className="mb-6 mt-6 gap-6 px-4">
        {notice}
        <FoodNutritionSectionCard
          food={{
            name: singleFood ? singleFood.name : meal.name,
            category: cardCategory,
            calories: scaledMeal.calories,
            protein: scaledMeal.protein,
            carbs: scaledMeal.carbs,
            fat: scaledMeal.fat,
          }}
          canEdit={false}
          mode="meal"
          nutritionalData={{ fiber: 0, saturatedFat: 0, sodium: 0 }}
          servingSize={1}
          servingBasis="per_serving"
          isLoadingDetails={false}
          intuitiveMode={intuitiveEatingMode}
          ingredients={singleFood ? undefined : reviewFoods}
        />

        <AiOutputNotice kind="estimate" />

        {singleFood ? (
          <TextButton
            label={t('food.estimateReview.changeSingle')}
            align="center"
            icon={Repeat}
            disabled={isLogging || isReplacing}
            onPress={() => startChange(0)}
          />
        ) : null}

        {reviewFoods.length > 1 ? (
          <MealReviewFoodList
            foods={reviewFoods}
            intuitiveMode={intuitiveEatingMode}
            disabled={isLogging || isReplacing}
            onChange={startChange}
          />
        ) : null}

        <ServingSizeSelector value={portionGrams} onChange={handlePortionGramsChange} />

        <DatePickerInput
          selectedDate={selectedDate}
          onPress={() => setShowDatePicker(true)}
          label={t('food.foodDetails.date')}
          variant="default"
        />

        <TimePickerInput
          selectedTime={selectedTime}
          onPress={() => setShowTimePicker(true)}
          variant="default"
        />

        <View>
          <Text
            className="mb-3 text-xs font-semibold"
            style={{ color: theme.colors.text.secondary }}
          >
            {t('meals.mealType')}
          </Text>
          <FilterTabs
            tabs={[
              { id: 'breakfast', label: t('food.meals.breakfast') },
              { id: 'lunch', label: t('food.meals.lunch') },
              { id: 'dinner', label: t('food.meals.dinner') },
              { id: 'snack', label: t('food.meals.snacks') },
              { id: 'other', label: t('food.meals.other') },
            ]}
            activeTab={selectedMealType}
            onTabChange={(tabId) => setSelectedMealType(tabId as MealType)}
            showContainer={false}
            scrollViewContentContainerStyle={{ paddingHorizontal: theme.spacing.padding.zero }}
          />
        </View>
      </View>

      <DatePickerModal
        visible={showDatePicker}
        onClose={() => setShowDatePicker(false)}
        selectedDate={selectedDate}
        onDateSelect={(date) => {
          setSelectedDate(localCalendarDayDate(date));
          setShowDatePicker(false);
        }}
      />
      <TimePickerModal
        visible={showTimePicker}
        onClose={() => setShowTimePicker(false)}
        selectedTime={selectedTime}
        title={t('timePicker.selectTime')}
        onTimeSelect={setSelectedTime}
      />
      {changingFood ? (
        <FoodSearchModal
          visible
          onClose={cancelChange}
          initialQuery={changingFood.name}
          mealType={selectedMealType}
          onFoodPicked={(picked) => void replace(picked)}
        />
      ) : null}
    </FullScreenModal>
  );
}
