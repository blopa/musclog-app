// Nutrition card examples rendered in isolation.
import type { Meta, StoryObj } from '@storybook/react-native';
import { View } from 'react-native';
import { fn } from 'storybook/test';

import { CaloriesRemainingCard } from '@/components/cards/CaloriesRemainingCard';
import { ChatMealCard } from '@/components/cards/ChatMealCard';
import { DailySummaryCard } from '@/components/cards/DailySummaryCard/DailySummaryCard';
import { DailySummaryEmptyState } from '@/components/cards/DailySummaryCard/DailySummaryEmptyState';
import { FoodInfoCard } from '@/components/cards/FoodInfoCard';
import { FoodItemCard } from '@/components/cards/FoodItemCard';
import { FoodSearchItemCard } from '@/components/cards/FoodSearchItemCard';
import { MacroCard } from '@/components/cards/MacroCard';
import { MealGroupCard } from '@/components/cards/MealGroupCard';
import { MealItemCard } from '@/components/cards/MealItemCard';
import { SameAsYesterdayCard } from '@/components/cards/SameAsYesterdayCard';
import { useTheme } from '@/hooks/useTheme';

const meta = { title: 'Cards/Nutrition' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

function CaloriesRemainingPreview() {
  const theme = useTheme();
  return (
    <CaloriesRemainingCard
      calories={{ consumed: 1800, total: 2200, percentage: 82 }}
      macros={{
        protein: {
          percentage: 40,
          amount: '120g',
          goal: 150,
          color: theme.colors.status.brandBright,
          progressColor: theme.colors.status.indigo,
        },
        carbs: {
          percentage: 50,
          amount: '200g',
          goal: 250,
          color: theme.colors.status.indigo,
          progressColor: theme.colors.status.brandBright,
        },
        fat: {
          percentage: 10,
          amount: '50g',
          goal: 80,
          color: theme.colors.status.error,
          progressColor: theme.colors.status.error,
        },
      }}
    />
  );
}

function MacroCardsPreview() {
  const theme = useTheme();
  return (
    <View className="flex-row gap-3">
      <MacroCard
        name="Protein"
        percentage={40}
        amount="120g"
        goal={150}
        color={theme.colors.macros.protein.text}
        progressColor={theme.colors.macros.protein.bg}
      />
      <MacroCard
        name="Carbs"
        percentage={45}
        amount="200g"
        goal={250}
        color={theme.colors.macros.carbs.text}
        progressColor={theme.colors.macros.carbs.bg}
      />
      <MacroCard
        name="Fat"
        percentage={15}
        amount="50g"
        goal={80}
        color={theme.colors.macros.fat.text}
        progressColor={theme.colors.macros.fat.bg}
      />
    </View>
  );
}

function FoodSearchItemPreview() {
  const theme = useTheme();
  return (
    <View style={{ gap: 16 }}>
      <FoodSearchItemCard
        food={{
          id: '1',
          source: 'local',
          name: 'Grilled Chicken Breast',
          description: 'Lean protein source',
          calories: 165,
          protein: 31,
          carbs: 0,
          fat: 3.6,
          grade: 'A',
          gradeColor: theme.colors.status.success,
        }}
        onAddPress={fn()}
      />
      <FoodSearchItemCard
        food={{
          id: '2',
          source: 'local',
          name: 'Brown Rice',
          description: 'Whole grain carbohydrate',
          calories: 216,
          protein: 5,
          carbs: 45,
          fat: 1.8,
        }}
        onAddPress={fn()}
      />
    </View>
  );
}

export const DailySummaryExample: Story = {
  render: (_args) => (
    <DailySummaryCard
      calories={{ consumed: 1800, goal: 2200 }}
      macros={{
        protein: { value: 165, goal: 220 },
        carbs: { value: 250, goal: 220 },
        fats: { value: 73, goal: 73 },
        fiber: { value: 18, goal: 25 },
      }}
    />
  ),
};

export const DailySummaryEmptyStateExample: Story = {
  render: (_args) => <DailySummaryEmptyState onSetGoals={fn()} />,
};

export const CaloriesRemainingExample: Story = {
  render: (_args) => <CaloriesRemainingPreview />,
};

export const FoodInfoExample: Story = {
  render: (_args) => (
    <FoodInfoCard
      food={{
        name: 'Grilled Chicken Breast',
        category: 'Protein',
        calories: 231,
        protein: 43,
        carbs: 0,
        fat: 5,
      }}
    />
  ),
};

export const MacroCardsExample: Story = {
  render: (_args) => <MacroCardsPreview />,
};

export const FoodItemExample: Story = {
  render: (_args) => (
    <View style={{ gap: 16 }}>
      <FoodItemCard
        name="Pancakes with Syrup"
        description="Fluffy pancakes with maple syrup"
        calories={320}
        protein={8}
        carbs={45}
        fat={12}
        onMorePress={fn()}
      />
      <FoodItemCard
        name="Caesar Salad"
        description="Fresh romaine lettuce with parmesan"
        calories={250}
        protein={15}
        carbs={12}
        fat={18}
        onMorePress={fn()}
      />
      <FoodItemCard
        name="Grilled Salmon"
        description="Atlantic salmon with lemon and herbs"
        calories={280}
        protein={35}
        carbs={0}
        fat={18}
        onMorePress={fn()}
      />
      <FoodItemCard
        name="Apple Slices"
        description="Fresh apple slices with peanut butter"
        calories={150}
        protein={4}
        carbs={20}
        fat={8}
        onMorePress={fn()}
      />
      <FoodItemCard
        name="Protein Shake"
        description="Post-workout recovery shake"
        calories={200}
        protein={25}
        carbs={15}
        fat={3}
        onMorePress={fn()}
      />
      <FoodItemCard
        name="Greek Yogurt Bowl"
        description="Image that fails to load"
        calories={180}
        protein={20}
        carbs={14}
        fat={4}
        image={{ uri: 'data:image/png;base64,broken' }}
        onMorePress={fn()}
      />
      <MealGroupCard
        name="Chicken Burrito Bowl"
        calories={640}
        protein={52}
        carbs={48}
        fat={22}
        onMorePress={fn()}
      />
      <MealGroupCard
        name="Pasta Night"
        calories={720}
        protein={24}
        carbs={110}
        fat={18}
        variant="compact"
        onMorePress={fn()}
      />
    </View>
  ),
};

export const ChatMealCardExample: Story = {
  render: (_args) => (
    <View style={{ gap: 16 }}>
      <ChatMealCard
        meals={[
          {
            mealType: 'snack',
            calories: 320,
            protein: 25,
            carbs: 45,
            fats: 8,
            wasTracked: false,
          },
        ]}
        onViewDetails={fn()}
      />
      <ChatMealCard
        meals={[
          {
            mealType: 'lunch',
            calories: 450,
            protein: 35,
            carbs: 52,
            fats: 12,
            wasTracked: false,
          },
        ]}
        onViewDetails={fn()}
      />
      <ChatMealCard
        meals={[
          {
            mealType: 'breakfast',
            calories: 280,
            protein: 20,
            carbs: 38,
            fats: 6,
            wasTracked: true,
          },
        ]}
        onViewDetails={fn()}
      />
    </View>
  ),
};

export const MealItemExample: Story = {
  render: (_args) => (
    <MealItemCard
      title="Breakfast"
      tags={['Healthy', 'Quick']}
      calories={350}
      macros={{ protein: '25g', carbs: '30g', fat: '10g' }}
      macroGrams={{ protein: 25, carbs: 30, fat: 10 }}
      onMenuPress={fn()}
    />
  ),
};

export const FoodSearchItemExample: Story = {
  render: (_args) => <FoodSearchItemPreview />,
};

export const SameAsYesterdayExample: Story = {
  render: (_args) => (
    <SameAsYesterdayCard
      yesterdayMealData={{
        logs: [],
        totalCalories: 450,
        totalProtein: 35,
        totalCarbs: 42,
        totalFat: 15,
        items: [
          { name: 'Grilled Chicken', calories: 180 },
          { name: 'Brown Rice', calories: 150 },
          { name: 'Broccoli', calories: 120 },
        ],
      }}
      mealLabel="Lunch"
      onAddAllPress={fn()}
    />
  ),
};
