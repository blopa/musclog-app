import type { Meta, StoryObj } from '@storybook/react-native';
import { type SetStateAction, useState } from 'react';
import { Text, View } from 'react-native';
import { fn } from 'storybook/test';

import { sampleFoodForm, sampleFoodPortions } from '@/.rnstorybook/fixtures/cardNutritionData';
import { CalorieResultFrame } from '@/components/nutrition/CalorieResultFrame';
import { CalorieResultSummary } from '@/components/nutrition/CalorieResultSummary';
import { CalorieTargetCard } from '@/components/nutrition/CalorieTargetCard';
import { CopyDayPromptCard } from '@/components/nutrition/CopyDayPromptCard';
import { FastingDayCard } from '@/components/nutrition/FastingDayCard';
import { FoodAmountInput } from '@/components/nutrition/FoodAmountInput';
import { FoodIdentityFields, FoodNameField } from '@/components/nutrition/FoodIdentityFields';
import { FoodLogDateTime } from '@/components/nutrition/FoodLogDateTime';
import { FoodNutritionFields } from '@/components/nutrition/FoodNutritionFields';
import { FoodSelectionBar } from '@/components/nutrition/FoodSelectionBar';
import { FoodServingSection } from '@/components/nutrition/FoodServingSection';
import { MealFavoriteToggle } from '@/components/nutrition/MealFavoriteToggle';
import { MealMacroIcon } from '@/components/nutrition/MealMacroIcon';
import { NamesYouUseRow } from '@/components/nutrition/NamesYouUseRow';
import { PastTdeeWindowNote } from '@/components/nutrition/PastTdeeWindowNote';
import { PlatedFoodLogSummary } from '@/components/nutrition/PlatedFoodLogSummary';
import { RecipeAmountInput } from '@/components/nutrition/RecipeAmountInput';
import { TargetFieldHeader } from '@/components/nutrition/TargetFieldHeader';
import type { FoodAmountValue } from '@/utils/foodAmountEntry';
import type { FoodEditFields } from '@/utils/foodEditForm';
import type { FoodFields } from '@/utils/foodFormFields';

const meta = { title: 'Nutrition/Editing and details' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

export const CalorieFrame: Story = {
  render: (_args) => (
    <CalorieResultFrame>
      <Text className="text-xl font-semibold text-text-primary">Estimated daily energy</Text>
      <Text className="text-3xl text-text-primary">2200 kcal</Text>
    </CalorieResultFrame>
  ),
};
function ResultSummary({ range = false }: { range?: boolean }) {
  return (
    <CalorieResultSummary
      formattedCalories="2,200"
      unitLabel="kcal"
      hasCalorieRange={range}
      formattedCalorieRange={range ? '2,100–2,300' : null}
      dailyCalorieDeficit={300}
      goalLabel="Gradual weight loss"
      formatEnergyWithUnit={(kcal) => `${kcal} kcal`}
    />
  );
}

export const CalorieSummarySingle: Story = { render: (_args) => <ResultSummary /> };
export const CalorieSummaryRange: Story = { render: (_args) => <ResultSummary range /> };

function TargetExample() {
  const [value, setValue] = useState('2200');
  const [editing, setEditing] = useState(false);
  return (
    <CalorieTargetCard
      value={value}
      inputValue={value}
      inputRef={null}
      isEditing={editing}
      onChangeText={setValue}
      onBlur={() => setEditing(false)}
      onSubmitEditing={() => setEditing(false)}
      onPressValue={() => setEditing(true)}
      unit="kcal"
      onIncrease={() => setValue(String((Number(value) || 0) + 50))}
      onDecrease={() => setValue(String(Math.max(0, (Number(value) || 0) - 50)))}
      estimate={{
        hint: 'Estimated 300 kcal below maintenance',
        balance: 'deficit',
        balanceLabel: 'Deficit',
        tissueHint: null,
      }}
    />
  );
}

export const CalorieTarget: Story = { render: (_args) => <TargetExample /> };
export const CopyPreviousDay: Story = { render: (_args) => <CopyDayPromptCard onPress={fn()} /> };
function FastingExample({ initial = false }: { initial?: boolean }) {
  const [fasted, setFasted] = useState(initial);
  return (
    <FastingDayCard
      isFasted={fasted}
      onMark={() => setFasted(true)}
      onUnmark={() => setFasted(false)}
    />
  );
}

export const FastingUnmarked: Story = { render: (_args) => <FastingExample /> };
export const FastingMarked: Story = { render: (_args) => <FastingExample initial /> };
export const FastingLoading: Story = {
  render: (_args) => <FastingDayCard isFasted={false} onMark={fn()} onUnmark={fn()} loading />,
};
function AmountExample({
  basis = 'per_100g',
  volume = false,
}: {
  basis?: 'per_100g' | 'per_serving';
  volume?: boolean;
}) {
  const [value, setValue] = useState<FoodAmountValue>({
    amount: basis === 'per_serving' ? 1 : 150,
  });
  return (
    <FoodAmountInput
      label="Amount"
      foodName={volume ? 'Orange juice' : 'Roasted chicken'}
      basis={basis}
      foodGramsPerMl={volume ? 1.05 : undefined}
      value={value}
      onChange={setValue}
    />
  );
}

export const FoodAmountMass: Story = { render: (_args) => <AmountExample /> };
export const FoodAmountVolume: Story = { render: (_args) => <AmountExample volume /> };
export const FoodAmountServings: Story = {
  render: (_args) => <AmountExample basis="per_serving" />,
};

function EditorExample({
  section,
}: {
  section: 'name' | 'identity' | 'nutrition' | 'serving' | 'servingLoading';
}) {
  const [form, setForm] = useState(sampleFoodForm);
  const [portions, setPortions] = useState(sampleFoodPortions);
  function setField<K extends keyof FoodFields>(key: K, value: SetStateAction<FoodFields[K]>) {
    setForm((previous) => ({
      ...previous,
      [key]:
        typeof value === 'function'
          ? (value as (previous: FoodFields[K]) => FoodFields[K])(previous[key])
          : value,
    }));
  }

  function setEditField<K extends keyof FoodEditFields>(
    key: K,
    value: SetStateAction<FoodEditFields[K]>
  ) {
    setForm((previous) => ({
      ...previous,
      [key]:
        typeof value === 'function'
          ? (value as (previous: FoodEditFields[K]) => FoodEditFields[K])(previous[key])
          : value,
    }));
  }

  switch (section) {
    case 'name':
      return <FoodNameField form={form} setField={setEditField} maxLength={70} />;
    case 'identity':
      return (
        <FoodIdentityFields
          form={form}
          setField={setEditField}
          onScanPress={fn()}
          onPickImage={fn()}
          onRemoveImage={() => setField('imageUrl', '')}
        />
      );
    case 'nutrition':
      return <FoodNutritionFields form={form} setField={setEditField} />;
    case 'serving':
    case 'servingLoading':
      return (
        <FoodServingSection
          form={form}
          setField={setField}
          portions={portions}
          isLoading={section === 'servingLoading'}
          onRemovePortion={(id) =>
            setPortions((previous) => previous.filter((portion) => portion.id !== id))
          }
          onAddPortion={() => setPortions(sampleFoodPortions)}
        />
      );
  }
}

export const FoodName: Story = { render: (_args) => <EditorExample section="name" /> };
export const IdentityFields: Story = { render: (_args) => <EditorExample section="identity" /> };
export const NutritionFields: Story = { render: (_args) => <EditorExample section="nutrition" /> };
export const ServingProperties: Story = { render: (_args) => <EditorExample section="serving" /> };
export const ServingPropertiesLoading: Story = {
  render: (_args) => <EditorExample section="servingLoading" />,
};

export const LoggedDateAndTime: Story = {
  render: (_args) => <FoodLogDateTime dateTime="23 Dec · 12:30 PM" />,
};
export const SelectionBar: Story = {
  render: (_args) => (
    <FoodSelectionBar
      itemCount={3}
      calories={640}
      intuitiveMode={false}
      onClose={fn()}
      onActionsPress={fn()}
    />
  ),
};
function FavoriteExample() {
  const [favorite, setFavorite] = useState(false);
  return <MealFavoriteToggle value={favorite} onValueChange={setFavorite} />;
}

export const MealFavorite: Story = { render: (_args) => <FavoriteExample /> };
export const MacroIcon: Story = {
  render: (_args) => (
    <View className="flex-row gap-8">
      <MealMacroIcon size={64} macros={{ protein: 38, carbs: 5, fat: 4 }} />
      <MealMacroIcon size={64} macros={{ protein: 4, carbs: 45, fat: 2 }} />
      <MealMacroIcon size={64} macros={{ protein: 4, carbs: 5, fat: 30 }} />
      <MealMacroIcon size={64} macros={{ protein: 0, carbs: 0, fat: 0 }} />
    </View>
  ),
};
export const NamesCount: Story = {
  render: (_args) => (
    <View className="gap-4">
      <NamesYouUseRow count={2} onEdit={fn()} />
      <NamesYouUseRow count={null} onEdit={fn()} />
    </View>
  ),
};
export const HistoricalTdeeWindow: Story = {
  render: (_args) => (
    <PastTdeeWindowNote startMs={Date.UTC(2026, 10, 1)} endMs={Date.UTC(2026, 10, 30)} />
  ),
};
export const PlatedLogSummary: Story = {
  render: (_args) => (
    <PlatedFoodLogSummary
      name="Chicken and rice bowl"
      mealType="Lunch"
      portion="1 serving · 400 g"
      dateTime="Today at 12:30"
    />
  ),
};
function RecipeAmountExample({ servings = false }: { servings?: boolean }) {
  const [grams, setGrams] = useState(200);
  return (
    <RecipeAmountInput
      label="Recipe amount"
      basis={servings ? 'per_serving' : 'per_gram'}
      referenceGrams={800}
      recipeServingsCount={4}
      amountGrams={grams}
      onChange={setGrams}
    />
  );
}

export const RecipeAmountGrams: Story = { render: (_args) => <RecipeAmountExample /> };
export const RecipeAmountServings: Story = { render: (_args) => <RecipeAmountExample servings /> };
export const TargetHeader: Story = {
  render: (_args) => (
    <View className="gap-4">
      <TargetFieldHeader
        label="Protein target"
        required
        action={{ label: 'Reset', onPress: fn() }}
      />
      <TargetFieldHeader label="Optional nutrition information" action={null} />
    </View>
  ),
};
