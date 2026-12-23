import type { Meta, StoryObj } from '@storybook/react-native';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { fn } from 'storybook/test';

import { FoodInfoCard } from '@/components/cards/FoodInfoCard';
import { FoodAmountInput } from '@/components/nutrition/FoodAmountInput';
import { FoodQuickActions } from '@/components/nutrition/FoodQuickActions';
import { IngredientReviewCard } from '@/components/nutrition/IngredientReviewCard';
import { IngredientReviewList } from '@/components/nutrition/IngredientReviewList';
import type { FoodAmountValue } from '@/utils/foodAmountEntry';

const meta = { title: 'Nutrition/Review and logging' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

const foods = [
  { key: 'chicken', name: 'Crispy fried chicken breast', amount: '150 g · 375 kcal' },
  { key: 'lettuce', name: 'Lettuce', amount: '15 g · 2 kcal' },
  {
    key: 'sauce',
    name: 'Extra long ingredient name with roasted garlic and basil mayonnaise',
    amount: '25 g · 170 kcal',
  },
];

export const IngredientReview: Story = {
  render: (_args) => (
    <IngredientReviewCard title="What you ate">
      <IngredientReviewList items={foods.map((food) => ({ ...food, onChange: fn() }))} />
    </IngredientReviewCard>
  ),
};

export const NoIngredients: Story = {
  render: (_args) => (
    <IngredientReviewCard title="What you ate">
      <IngredientReviewList items={[]} />
      <Text className="py-2 text-sm text-text-secondary">No ingredients to review.</Text>
    </IngredientReviewCard>
  ),
};

export const NutritionSummary: Story = {
  render: (_args) => (
    <FoodInfoCard
      food={{
        name: 'Chicken burger',
        category: '3 foods',
        calories: 547,
        protein: 30,
        carbs: 42,
        fat: 28,
        source: 'ai',
      }}
      showChart
    />
  ),
};

function ServingExample() {
  const [amount, setAmount] = useState<FoodAmountValue>({ amount: 150 });
  return (
    <View testID="portion-story">
      <FoodAmountInput
        value={amount}
        onChange={setAmount}
        showUnitSelector
        massFractionDigits={2}
        framed
      />
    </View>
  );
}

export const PortionSelector: Story = { render: (_args) => <ServingExample /> };

export const QuickActions: Story = {
  render: (_args) => (
    <FoodQuickActions
      selectedActions={['scan', 'search', 'customMeal']}
      handlers={{ scan: fn(), search: fn(), customMeal: fn() }}
      onMoreOptions={fn()}
    />
  ),
};
export const LoadingQuickActions: Story = {
  render: (_args) => (
    <FoodQuickActions
      selectedActions={['scan', 'search', 'customMeal']}
      handlers={{}}
      onMoreOptions={fn()}
      isLoading
    />
  ),
};
