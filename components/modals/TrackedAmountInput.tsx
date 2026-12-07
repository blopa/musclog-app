import type { Dispatch, SetStateAction } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { FoodAmountInput } from '@/components/nutrition/FoodAmountInput';
import { ServingSizeSelector } from '@/components/ServingSizeSelector';
import { StepperInput } from '@/components/theme/StepperInput';
import { TextButton } from '@/components/theme/TextButton';
import type Food from '@/database/models/Food';
import type { FoodAmountValue } from '@/utils/foodAmountEntry';
import type { VolumeEntry } from '@/utils/foodVolume';

export type AmountEntry = { mode: 'portions' } | { mode: 'volume'; volume: VolumeEntry };

type ProductMeasure = { name: string; gramWeight: number };

export type TrackedAmountSource =
  | { kind: 'meal'; totalGrams: number }
  | {
      kind: 'food';
      volumeFood: Food | null;
      amountEntry: AmountEntry;
      onAmountEntryModeChange: Dispatch<SetStateAction<AmountEntry>>;
      onAmountEntryChange: (next: FoodAmountValue) => void;
      food: Food | undefined;
      foodName: string;
      productServingSize: number | undefined;
      productMeasures: ProductMeasure[] | undefined;
    };

export type TrackedAmountInputProps = {
  value: number;
  onChange: Dispatch<SetStateAction<number>>;
  countsServings: boolean;
  servingUnitLabel: string;
  source: TrackedAmountSource;
};

export function TrackedAmountInput({
  value,
  onChange,
  countsServings,
  servingUnitLabel,
  source,
}: TrackedAmountInputProps) {
  const { t } = useTranslation();

  if (countsServings) {
    return (
      <View className="rounded-card border border-border-light bg-bg-card p-4">
        <StepperInput
          label={t('food.foodDetails.servings')}
          value={value}
          step={0.5}
          maxFractionDigits={2}
          onIncrement={() => onChange((prev) => prev + 0.5)}
          onDecrement={() => onChange((prev) => Math.max(0.5, prev - 0.5))}
          onChangeValue={onChange}
          unit={servingUnitLabel || t('food.foodDetails.serving')}
        />
      </View>
    );
  }

  if (source.kind === 'meal') {
    const totalMealGrams = source.totalGrams;

    return (
      <ServingSizeSelector
        value={value}
        onChange={(v) => onChange(Math.round(v))}
        quickSizes={
          totalMealGrams > 0
            ? [
                { label: '½×', value: Math.round(totalMealGrams * 0.5) },
                { label: '1×', value: totalMealGrams },
                { label: '1½×', value: Math.round(totalMealGrams * 1.5) },
                { label: '2×', value: totalMealGrams * 2 },
              ]
            : []
        }
      />
    );
  }

  const { volumeFood, amountEntry } = source;

  return (
    <View className="gap-3">
      {volumeFood && amountEntry.mode === 'volume' ? (
        <View className="rounded-card border border-border-light bg-bg-card p-4">
          <FoodAmountInput
            label={t('food.addFoodItemToMeal.amount')}
            foodName={volumeFood.name ?? source.foodName}
            basis="per_100g"
            value={{ amount: value, ...amountEntry.volume }}
            foodGramsPerMl={volumeFood.gramsPerMl}
            onChange={source.onAmountEntryChange}
            testID="food-details-amount"
          />
        </View>
      ) : (
        <ServingSizeSelector
          value={value}
          onChange={onChange}
          food={source.food}
          productServingSize={source.productServingSize}
          productMeasures={source.productMeasures}
          showPortionSelector={source.food !== undefined}
        />
      )}
      {volumeFood ? (
        <TextButton
          label={
            amountEntry.mode === 'volume'
              ? t('food.volume.usePortions')
              : t('food.volume.useVolume')
          }
          onPress={() =>
            source.onAmountEntryModeChange(
              amountEntry.mode === 'volume' ? { mode: 'portions' } : { mode: 'volume', volume: {} }
            )
          }
          testID="food-details-volume-toggle"
        />
      ) : null}
    </View>
  );
}
