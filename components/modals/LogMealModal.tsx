import { Check, Repeat } from 'lucide-react-native';
import { type ReactNode, useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AiOutputNotice } from '@/components/ai/AiOutputNotice';
import { FoodNutritionSectionCard } from '@/components/cards/FoodNutritionSectionCard';
import { DiaryLogFields } from '@/components/nutrition/DiaryLogFields';
import { FoodAmountInput } from '@/components/nutrition/FoodAmountInput';
import { Button } from '@/components/theme/Button';
import { TextButton } from '@/components/theme/TextButton';
import { FoodService } from '@/database/services/FoodService';
import { useDiscardGuard } from '@/hooks/useDiscardGuard';
import { useKeyedAsync } from '@/hooks/useKeyedAsync';
import { useKeyedState } from '@/hooks/useKeyedState';
import { useMealReviewFoods } from '@/hooks/useMealReviewFoods';
import { NestedModalScope, useCloseAfterNestedModals } from '@/hooks/useNestedModalGuard';
import { useSettings } from '@/hooks/useSettings';
import { useSubModalVisibility } from '@/hooks/useSubModalVisibility';
import { clockTime, localCalendarDayDate } from '@/utils/calendarDate';
import { storedMealCarbs } from '@/utils/carbsConvention';
import type { TrackMealIngredient } from '@/utils/coachAI';
import { defaultMealType } from '@/utils/defaultMealType';
import { flushLoadingPaint } from '@/utils/flushLoadingPaint';
import { sanitizeVolumeEntry } from '@/utils/foodAmountEntry';
import { dishGrams, withDishGrams } from '@/utils/mealReviewDishes';
import { singleFoodOf, trackedMealTotals } from '@/utils/trackedMealTotals';

import { DatePickerModal } from './DatePickerModal';
import { DiscardChangesModal } from './DiscardChangesModal';
import { DraftIngredientDetailsModal } from './DraftIngredientDetailsModal';
import { FoodSearchModal } from './FoodSearchModal';
import { FullScreenModal } from './FullScreenModal';
import { type MealReviewDish, MealReviewDishList } from './MealReviewDishList';
import { MealReviewFoodList, type MealReviewFoodSource } from './MealReviewFoodList';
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
  initialDate?: Date;
  notice?: ReactNode;
} & (
  | {
      mode?: 'log';
      initialMealType?: MealType;
      initialTime?: Date;
      initialChangedRows?: never;
      onLogMeal: (data: LogMealData) => void | Promise<void>;
      onApply?: never;
    }
  | {
      mode: 'draft';
      initialMealType: MealType;
      initialTime: Date;
      initialChangedRows?: number[];
      onApply: (data: MealDraftData) => void;
      onLogMeal?: never;
    }
) &
  (
    | { edit: MealReviewEdit; onEdit: (patch: MealReviewEdit) => void }
    | { edit?: never; onEdit?: never }
  );

export type MealDraftData = {
  mealType: MealType;
  time: Date;
  ingredients: TrackMealIngredient[];
  changedRows: number[] | undefined;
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
  savedMeal: { labelKey: 'food.estimateReview.yourMeal' },
  yours: { labelKey: 'food.estimateReview.fromDatabase' },
  savedEstimate: { labelKey: 'food.estimateReview.savedEstimate' },
  estimate: { labelKey: 'food.estimateReview.newFood' },
} as const satisfies Record<MealReviewFoodSource, { labelKey: string }>;

const MIN_PORTION_G = 1;
const MAX_PORTION_G = 9999;

const withSanitizedVolume = (row: TrackMealIngredient): TrackMealIngredient =>
  row.volume ? { ...row, volume: sanitizeVolumeEntry(row.volume) } : row;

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
  mode = 'log',
  initialMealType,
  initialDate,
  initialTime,
  initialChangedRows,
  onLogMeal,
  onApply,
  edit: ownerEdit,
  onEdit,
  notice,
}: LogMealModalProps) {
  const { t } = useTranslation();
  const { intuitiveEatingMode } = useSettings();
  const isDraft = mode === 'draft';
  const [localEdit, setLocalEdit] = useKeyedState<MealReviewEdit>(
    () => (initialChangedRows ? { changedRows: initialChangedRows } : {}),
    [ingredients]
  );
  const edit = ownerEdit ?? localEdit;
  const applyEdit = useCallback(
    (patch: MealReviewEdit) => {
      if (onEdit) {
        onEdit(patch);

        return;
      }

      setLocalEdit((current) => ({ ...current, ...patch }));
    },
    [onEdit, setLocalEdit]
  );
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
    (previous) =>
      previous === undefined || visible ? (initialTime ?? new Date()) : previous.value,
    syncKeyDeps
  );
  const [showTimePicker, setShowTimePicker] = useSubModalVisibility(visible);
  const [selectedMealType, setSelectedMealType] = useKeyedState<MealType>(
    (previous) =>
      previous === undefined || visible ? (initialMealType ?? defaultMealType()) : previous.value,
    syncKeyDeps
  );
  const {
    foods,
    items,
    dishes,
    changing,
    isReplacing,
    startChange,
    cancelChange,
    replace,
    startEdit,
    details,
    setGrams,
    setSingleFoodAmount,
    rememberChanged,
  } = useMealReviewFoods({
    ingredients,
    edit,
    onEdit: applyEdit,
    visible,
    mealType: selectedMealType,
  });
  const [isLogging, setIsLogging] = useState(false);

  const totals = useMemo(() => (foods.length > 0 ? trackedMealTotals(foods) : meal), [foods, meal]);

  const referenceGrams = Math.max(totals.grams ?? 100, 1);
  const hasDishCards = dishes.length > 1;
  const portionGrams = hasDishCards ? referenceGrams : (edit.portionGrams ?? referenceGrams);

  const portionScale = portionGrams / referenceGrams;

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
  const singleIngredient = singleFood ? foods[0] : undefined;
  const singleFoodId =
    visible && singleIngredient && !singleIngredient.mealId
      ? (singleIngredient.foodId ?? null)
      : null;
  const { value: singleFoodRecord } = useKeyedAsync(
    singleFoodId,
    async (id) => (await FoodService.getLiveFoodsByIds([id])).get(id),
    undefined,
    { scope: 'LogMealModal.singleFood' }
  );
  const heading =
    singleFood && singleFood.source !== 'savedMeal'
      ? t('food.estimateReview.logFood')
      : t('meals.logMeal');
  let cardCategory = meal.type;
  if (singleFood) {
    cardCategory = singleFood.source ? t(SINGLE_FOOD_SOURCES[singleFood.source].labelKey) : '';
  }

  const dishCards: MealReviewDish[] = hasDishCards
    ? dishes.map(({ positions, tag }) => {
        const ingredients = positions.map((position) => reviewFoods[position]);
        const [first] = ingredients;
        const single = ingredients.length === 1;

        return {
          positions,
          canChange: single || tag !== undefined,
          ingredients,
          name: single ? first.name : (tag?.name ?? meal.name),
          grams: dishGrams(foods, positions),
          kcal: ingredients.reduce((total, ingredient) => total + ingredient.kcal, 0),
          source: single ? first.source : null,
        };
      })
    : [];
  const onlyDish = dishes.length === 1 ? dishes[0] : undefined;
  const canChangeDish = !singleFood && onlyDish?.tag !== undefined;

  const handlePortionGramsChange = useCallback(
    (g: number) => applyEdit({ portionGrams: clampPortionGrams(g) }),
    [applyEdit]
  );

  const nested = useCloseAfterNestedModals(onClose);
  const isDirty =
    isDraft &&
    (edit.ingredients !== undefined ||
      edit.portionGrams !== undefined ||
      selectedMealType !== initialMealType ||
      (initialTime !== undefined && clockTime(selectedTime) !== clockTime(initialTime)));
  const guard = useDiscardGuard({ visible, isDirty, onDiscard: nested.closeAfterNested });

  const handleApply = () => {
    const everything = foods.map((_, index) => index);
    const amount = clampPortionGrams(portionGrams);
    const rows =
      !hasDishCards && Math.abs(dishGrams(foods, everything) - amount) > 1e-6
        ? withDishGrams(foods, everything, amount)
        : foods;

    onApply?.({
      mealType: selectedMealType,
      time: selectedTime,
      ingredients: rows.map(withSanitizedVolume),
      changedRows: edit.changedRows,
    });
    onClose();
  };

  const handleLogMeal = useCallback(async () => {
    setIsLogging(true);
    await flushLoadingPaint();

    try {
      await onLogMeal?.({
        date: selectedDate,
        time: selectedTime,
        mealType: selectedMealType,
        portionGrams: hasDishCards ? portionGrams : clampPortionGrams(portionGrams),
        ingredients: foods.map(withSanitizedVolume),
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
    hasDishCards,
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
      label={isDraft ? t('food.dayReview.done') : heading}
      variant="gradientCta"
      size="md"
      width="full"
      icon={Check}
      onPress={isDraft ? handleApply : handleLogMeal}
      loading={isLogging || isReplacing}
      disabled={isLogging || isReplacing || (!hasDishCards && portionGrams <= 0)}
    />
  );

  let amountControl: ReactNode;
  if (!hasDishCards) {
    amountControl =
      singleFood && singleIngredient ? (
        <FoodAmountInput
          foodName={singleFood.name}
          basis="per_100g"
          food={singleFoodRecord}
          value={{ amount: portionGrams, ...singleIngredient.volume }}
          foodGramsPerMl={singleFoodRecord?.gramsPerMl}
          onChange={setSingleFoodAmount}
          showUnitSelector
          allowVolume
          framed
        />
      ) : (
        <FoodAmountInput
          basis="per_100g"
          value={{ amount: portionGrams }}
          onChange={(next) => handlePortionGramsChange(next.amount)}
          allowVolume={false}
          framed
        />
      );
  }

  return (
    <FullScreenModal
      visible={visible}
      onClose={isDraft ? guard.requestClose : onClose}
      title={isDraft ? t('food.dayReview.editMeal') : heading}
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
          <MealReviewFoodList
            foods={reviewFoods}
            intuitiveMode={intuitiveEatingMode}
            disabled={isLogging || isReplacing}
            onEdit={(index) => startEdit(index, portionGrams)}
            showTitle={false}
          />
        ) : null}

        {canChangeDish ? (
          <TextButton
            label={t('food.estimateReview.changeDish')}
            align="center"
            icon={Repeat}
            disabled={isLogging || isReplacing}
            onPress={() => startChange(onlyDish.positions)}
          />
        ) : null}

        {hasDishCards ? (
          <MealReviewDishList
            dishes={dishCards}
            intuitiveMode={intuitiveEatingMode}
            disabled={isLogging || isReplacing}
            onChange={startChange}
            onEdit={(position) => startEdit(position)}
            onGrams={setGrams}
          />
        ) : null}

        {!hasDishCards && reviewFoods.length > 1 ? (
          <MealReviewFoodList
            foods={reviewFoods}
            intuitiveMode={intuitiveEatingMode}
            disabled={isLogging || isReplacing}
            onEdit={(index) => startEdit(index, portionGrams)}
          />
        ) : null}

        <DiaryLogFields
          amount={amountControl}
          mealType={selectedMealType}
          onMealTypeChange={setSelectedMealType}
          date={isDraft ? undefined : selectedDate}
          onPressDate={isDraft ? undefined : () => setShowDatePicker(true)}
          time={selectedTime}
          onPressTime={() => setShowTimePicker(true)}
          pickerVariant="default"
        />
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
      {details ? <DraftIngredientDetailsModal {...details} /> : null}
      <NestedModalScope closer={nested}>
        <DiscardChangesModal {...guard.confirmationProps} />
      </NestedModalScope>
      {changing ? (
        <FoodSearchModal
          visible
          onClose={cancelChange}
          initialQuery={changing.name}
          mealType={selectedMealType}
          onFoodPicked={(food) => void replace({ food })}
          onMealPicked={changing.isWholeDish ? (meal) => void replace({ meal }) : undefined}
        />
      ) : null}
    </FullScreenModal>
  );
}
