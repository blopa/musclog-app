import type { Meta, StoryObj } from '@storybook/react-native';
import { useState } from 'react';
import { Text } from 'react-native';

import { sampleFood, sampleMeal } from '@/.rnstorybook/fixtures/cardNutritionData';
import { EmptyResultsState } from '@/components/nutrition/mealPicker/EmptyResultsState';
import { FoodResultCard } from '@/components/nutrition/mealPicker/FoodResultCard';
import { RecipeResultCard } from '@/components/nutrition/mealPicker/RecipeResultCard';
import { SelectableResultCard } from '@/components/nutrition/mealPicker/SelectableResultCard';
import type { FoodAmountValue } from '@/utils/foodAmountEntry';

const meta = { title: 'Nutrition/Meal picker' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

export const EmptySearchResults: Story = {
  render: (_args) => <EmptyResultsState message="No foods match your search." />,
};
function SelectableExample() {
  const [selected, setSelected] = useState(false);
  return (
    <SelectableResultCard
      isSelected={selected}
      onToggle={() => setSelected((value) => !value)}
      accessibilityRole="checkbox"
      accessibilityLabel="Sample selectable result"
      expanded={<Text className="text-text-secondary">Selected item details</Text>}
    >
      <Text className="text-text-primary">Chicken and rice</Text>
    </SelectableResultCard>
  );
}

export const SelectableResult: Story = { render: (_args) => <SelectableExample /> };
function FoodExample({ initial = false }: { initial?: boolean }) {
  const [selected, setSelected] = useState(initial);
  const [amount, setAmount] = useState<FoodAmountValue>({ amount: 150 });
  return (
    <FoodResultCard
      food={sampleFood}
      isSelected={selected}
      onToggle={() => setSelected((value) => !value)}
      value={amount}
      onValueChange={setAmount}
    />
  );
}

export const FoodResult: Story = { render: (_args) => <FoodExample /> };
export const FoodResultSelected: Story = { render: (_args) => <FoodExample initial /> };
function RecipeExample({ initial = false }: { initial?: boolean }) {
  const [selected, setSelected] = useState(initial);
  const [grams, setGrams] = useState(200);
  return (
    <RecipeResultCard
      option={{ meal: sampleMeal, referenceGrams: 800, calories: 1200 }}
      isSelected={selected}
      amountGrams={grams}
      onToggle={() => setSelected((value) => !value)}
      onAmountChange={setGrams}
    />
  );
}

export const RecipeResult: Story = { render: (_args) => <RecipeExample /> };
export const RecipeResultSelected: Story = { render: (_args) => <RecipeExample initial /> };
