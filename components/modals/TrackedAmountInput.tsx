import type { Dispatch, SetStateAction } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { FoodAmountInput } from '@/components/nutrition/FoodAmountInput';
import { ServingSizeSelector } from '@/components/ServingSizeSelector';
import { SkinBox } from '@/components/skin/SkinBox';
import { StepperInput } from '@/components/theme/StepperInput';
import { TextButton } from '@/components/theme/TextButton';
import type Food from '@/database/models/Food';
import type { FoodAmountValue } from '@/utils/foodAmountEntry';
import type { VolumeEntry } from '@/utils/foodVolume';

export type AmountEntry = { mode: 'portions' } | { mode: 'volume'; volume: VolumeEntry };

type ProductMeasure = { name: string; gramWeight: number };

type Amount = {
  value: number;
  onChange: Dispatch<SetStateAction<number>>;
};

type ServingsAmount = Amount & { kind: 'servings'; unitLabel: string };

type MealGramsAmount = Amount & { kind: 'mealGrams'; totalGrams: number };

type FoodGramsAmount = Amount & {
  kind: 'foodGrams';
  food: Food | undefined;
  foodName: string;
  amountEntry: AmountEntry;
  onSwitchEntry: Dispatch<SetStateAction<AmountEntry>>;
  onVolumeChange: (next: FoodAmountValue) => void;
  productServingSize: number | undefined;
  productMeasures: ProductMeasure[] | undefined;
};

export type TrackedAmountInputProps = ServingsAmount | MealGramsAmount | FoodGramsAmount;

function ServingsInput({ value, onChange, unitLabel }: ServingsAmount) {
  const { t } = useTranslation();

  return (
    <SkinBox className="rounded-card border border-border-light bg-bg-card p-4">
      <StepperInput
        label={t('food.foodDetails.servings')}
        value={value}
        step={0.5}
        maxFractionDigits={2}
        onIncrement={() => onChange((prev) => prev + 0.5)}
        onDecrement={() => onChange((prev) => Math.max(0.5, prev - 0.5))}
        onChangeValue={onChange}
        unit={unitLabel || t('food.foodDetails.serving')}
      />
    </SkinBox>
  );
}

function MealGramsInput({ value, onChange, totalGrams }: MealGramsAmount) {
  return (
    <ServingSizeSelector
      value={value}
      onChange={(v) => onChange(Math.round(v))}
      quickSizes={
        totalGrams > 0
          ? [
              { label: '½×', value: Math.round(totalGrams * 0.5) },
              { label: '1×', value: totalGrams },
              { label: '1½×', value: Math.round(totalGrams * 1.5) },
              { label: '2×', value: totalGrams * 2 },
            ]
          : []
      }
    />
  );
}

function FoodGramsInput({
  value,
  onChange,
  food,
  foodName,
  amountEntry,
  onSwitchEntry,
  onVolumeChange,
  productServingSize,
  productMeasures,
}: FoodGramsAmount) {
  const { t } = useTranslation();

  return (
    <View className="gap-3">
      {food && amountEntry.mode === 'volume' ? (
        <SkinBox className="rounded-card border border-border-light bg-bg-card p-4">
          <FoodAmountInput
            label={t('food.addFoodItemToMeal.amount')}
            foodName={food.name ?? foodName}
            basis="per_100g"
            value={{ amount: value, ...amountEntry.volume }}
            foodGramsPerMl={food.gramsPerMl}
            onChange={onVolumeChange}
            testID="food-details-amount"
          />
        </SkinBox>
      ) : (
        <ServingSizeSelector
          value={value}
          onChange={onChange}
          food={food}
          productServingSize={productServingSize}
          productMeasures={productMeasures}
          showPortionSelector={food !== undefined}
        />
      )}
      {food ? (
        <TextButton
          label={
            amountEntry.mode === 'volume'
              ? t('food.volume.usePortions')
              : t('food.volume.useVolume')
          }
          onPress={() =>
            onSwitchEntry(
              amountEntry.mode === 'volume' ? { mode: 'portions' } : { mode: 'volume', volume: {} }
            )
          }
          testID="food-details-volume-toggle"
        />
      ) : null}
    </View>
  );
}

export function TrackedAmountInput(props: TrackedAmountInputProps) {
  switch (props.kind) {
    case 'servings':
      return <ServingsInput {...props} />;
    case 'mealGrams':
      return <MealGramsInput {...props} />;
    case 'foodGrams':
      return <FoodGramsInput {...props} />;
  }
}
