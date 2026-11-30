import { Check, Repeat } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { AiOutputNotice } from '@/components/ai/AiOutputNotice';
import { FoodNutritionSectionCard } from '@/components/cards/FoodNutritionSectionCard';
import { FilterTabs } from '@/components/FilterTabs';
import { ServingSizeSelector } from '@/components/ServingSizeSelector';
import { Button } from '@/components/theme/Button';
import { TextButton } from '@/components/theme/TextButton';
import { useSnackbar } from '@/context/SnackbarContext';
import { FoodAliasService, type PickedFood } from '@/database/services/FoodAliasService';
import { useOnChange } from '@/hooks/useOnChange';
import { useSettings } from '@/hooks/useSettings';
import { type StoredFoodSummary, useStoredFoods } from '@/hooks/useStoredFoods';
import { useTheme } from '@/hooks/useTheme';
import type { UnifiedFoodResult } from '@/hooks/useUnifiedFoodSearch';
import { ingredientFromPickedFood } from '@/services/pickedFoodIngredient';
import { localCalendarDayDate } from '@/utils/calendarDate';
import { storedMealCarbs } from '@/utils/carbsConvention';
import type { TrackMealIngredient } from '@/utils/coachAI';
import { flushLoadingPaint } from '@/utils/flushLoadingPaint';
import { handleError } from '@/utils/handleError';
import { trackedMealTotals } from '@/utils/trackedMealTotals';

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

const REFUSED_PICKS = {
  perServing: { messageKey: 'food.estimateReview.perServing' },
  noNutrition: { messageKey: 'food.estimateReview.noNutrition' },
} as const;

function foodSource(
  food: TrackMealIngredient,
  stored: StoredFoodSummary | undefined
): MealReviewFoodSource | null {
  if (!food.foodId) {
    return 'estimate';
  }

  if (!stored) {
    return null;
  }

  return stored.isAiGenerated ? 'savedEstimate' : 'yours';
}

async function rememberPickedFoods(picks: PickedFood[]): Promise<void> {
  if (picks.length === 0) {
    return;
  }

  try {
    await FoodAliasService.remember(picks);
  } catch (error) {
    handleError(error, 'LogMealModal.rememberPickedFoods', { showSnackbar: false });
  }
}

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
}: LogMealModalProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { intuitiveEatingMode } = useSettings();
  const { showSnackbar } = useSnackbar();
  const [foods, setFoods] = useState(() => ingredients ?? []);
  const [changedRows, setChangedRows] = useState<ReadonlySet<number>>(() => new Set());
  const [changingIndex, setChangingIndex] = useState<number | null>(null);
  const [isReplacing, setIsReplacing] = useState(false);
  useOnChange(ingredients, () => {
    setFoods(ingredients ?? []);
    setChangedRows(new Set());
  });
  const storedFoods = useStoredFoods(foods);
  const [selectedDate, setSelectedDate] = useState(() =>
    localCalendarDayDate(initialDate ?? new Date())
  );
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [selectedTime, setSelectedTime] = useState(() => new Date());
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [selectedMealType, setSelectedMealType] = useState<MealType>(initialMealType ?? 'lunch');
  const [isLogging, setIsLogging] = useState(false);

  const referenceGrams = useMemo(() => Math.max(meal.grams ?? 100, 1), [meal.grams]);

  const [portionGrams, setPortionGrams] = useState(referenceGrams);

  useEffect(() => {
    if (visible) {
      const syncGrams = () => {
        setPortionGrams(referenceGrams);
      };

      syncGrams();
    }
  }, [visible, referenceGrams]);

  useEffect(() => {
    if (visible) {
      const syncDateTime = () => {
        setSelectedDate(localCalendarDayDate(initialDate ?? new Date()));
        setSelectedTime(new Date());
        setSelectedMealType(initialMealType ?? 'lunch');
      };

      syncDateTime();
    }
  }, [visible, initialDate, initialMealType]);

  useEffect(() => {
    if (!visible) {
      const reset = () => {
        setShowDatePicker(false);
        setShowTimePicker(false);
        setChangingIndex(null);
      };

      reset();
    }
  }, [visible]);

  const portionScale = portionGrams / referenceGrams;

  const totals = useMemo(() => (foods.length > 0 ? trackedMealTotals(foods) : meal), [foods, meal]);

  const scaledMeal = {
    calories: totals.calories * portionScale,
    protein: totals.protein * portionScale,
    carbs: totals.carbs * portionScale,
    fat: totals.fat * portionScale,
  };

  const reviewFoods = foods.map((food) => {
    const stored = food.foodId ? storedFoods.get(food.foodId) : undefined;

    return {
      name: stored?.name ?? food.name,
      kcal: food.kcal * portionScale,
      protein: food.protein * portionScale,
      carbs: storedMealCarbs(food) * portionScale,
      fat: food.fat * portionScale,
      grams: food.grams * portionScale,
      source: foodSource(food, stored),
    };
  });

  const singleFood = reviewFoods.length === 1 ? reviewFoods[0] : undefined;
  const heading = singleFood ? t('food.estimateReview.logFood') : t('meals.logMeal');
  let cardCategory = meal.type;
  if (singleFood) {
    cardCategory = singleFood.source ? t(SINGLE_FOOD_SOURCES[singleFood.source].labelKey) : '';
  }

  const replaceFood = useCallback(
    async (picked: UnifiedFoodResult) => {
      const index = changingIndex;
      setChangingIndex(null);
      if (index === null) {
        return;
      }

      setIsReplacing(true);
      try {
        const result = await ingredientFromPickedFood(foods[index], picked);
        if (result.ok) {
          setFoods((current) =>
            current.map((food, position) => (position === index ? result.ingredient : food))
          );
          setChangedRows((current) => new Set(current).add(index));
        } else {
          showSnackbar('error', t(REFUSED_PICKS[result.reason].messageKey));
        }
      } catch (error) {
        handleError(error, 'LogMealModal.replaceFood', { showSnackbar: false });
        showSnackbar('error', t('food.estimateReview.replaceFailed'));
      } finally {
        setIsReplacing(false);
      }
    },
    [changingIndex, foods, showSnackbar, t]
  );

  const handlePortionGramsChange = useCallback((g: number) => {
    setPortionGrams(clampPortionGrams(g));
  }, []);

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
      await rememberPickedFoods(
        foods.flatMap(({ name, foodId }, index) =>
          changedRows.has(index) && foodId ? [{ name, foodId }] : []
        )
      );
      onClose();
    } catch (error) {
      console.error('[LogMealModal] logging failed:', error);
    } finally {
      setIsLogging(false);
    }
  }, [
    changedRows,
    foods,
    onClose,
    onLogMeal,
    portionGrams,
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
            onPress={() => setChangingIndex(0)}
          />
        ) : null}

        {reviewFoods.length > 1 ? (
          <MealReviewFoodList
            foods={reviewFoods}
            intuitiveMode={intuitiveEatingMode}
            disabled={isLogging || isReplacing}
            onChange={setChangingIndex}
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
      {changingIndex !== null && foods[changingIndex] ? (
        <FoodSearchModal
          visible
          onClose={() => setChangingIndex(null)}
          initialQuery={foods[changingIndex].name}
          mealType={selectedMealType}
          onFoodPicked={(picked) => void replaceFood(picked)}
        />
      ) : null}
    </FullScreenModal>
  );
}
