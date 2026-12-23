import type { Meta, StoryObj } from '@storybook/react-native';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { fn } from 'storybook/test';

import {
  sampleGoal,
  sampleIngredients,
  sampleNote,
} from '@/.rnstorybook/fixtures/cardNutritionData';
import { AdditionalNutritionCard } from '@/components/cards/AdditionalNutritionCard';
import { CardSelectionCheck } from '@/components/cards/CardSelectionCheck';
import { CardStatRow } from '@/components/cards/CardStatRow';
import { DailyIntakeCard } from '@/components/cards/DailySummaryCard/DailyIntakeCard';
import { DailySummaryCardSkeleton } from '@/components/cards/DailySummaryCard/DailySummaryCardSkeleton';
import { SummaryHeadline } from '@/components/cards/DailySummaryCard/SummaryHeadline';
import { ExerciseGoalHistoryCard } from '@/components/cards/ExerciseGoalHistoryCard';
import { FoodNutritionSectionCard } from '@/components/cards/FoodNutritionSectionCard';
import { IngredientListModal } from '@/components/cards/IngredientListModal';
import { MealGroupCard } from '@/components/cards/MealGroupCard';
import { MealNutritionHighlightCard } from '@/components/cards/MealNutritionHighlightCard';
import { NoteCard } from '@/components/cards/NoteCard';
import { NoteRow } from '@/components/cards/NoteRow';
import { NutritionQualityData } from '@/components/cards/NutritionQualityData';
import { PhysiologicalInsightsCard } from '@/components/cards/PhysiologicalInsightsCard';
import { SkinCard } from '@/components/cards/SkinCard';
import { Button } from '@/components/theme/Button';

const meta = { title: 'Cards/Details and variants' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

export const AdditionalNutrition: Story = {
  render: (_args) => (
    <View className="gap-4">
      <AdditionalNutritionCard
        title="Micronutrients"
        rows={[
          { key: 'potassium', label: 'Potassium', value: '730 mg' },
          { key: 'fiber', label: 'Fiber', value: '8.5 g' },
        ]}
      />
      <AdditionalNutritionCard
        title="Additional nutrition"
        loadingLabel="Checking nutrition information"
      />
      <AdditionalNutritionCard
        title="Private values"
        rows={[{ key: 'fiber', label: 'Fiber', value: '8.5 g' }]}
        blurValues
      />
    </View>
  ),
};
export const SelectionIndicator: Story = {
  render: (_args) => (
    <View className="flex-row items-center gap-8">
      <CardSelectionCheck selected={false} />
      <CardSelectionCheck selected />
    </View>
  ),
};
export const CardStats: Story = {
  render: (_args) => {
    const stats = [
      { label: 'Protein', value: '53 g' },
      { label: 'Carbs', value: '42 g' },
      { label: 'Fat', value: '8 g' },
    ];
    return (
      <View className="gap-5">
        <CardStatRow stats={stats} />
        <CardStatRow stats={stats} compact blurred />
      </View>
    );
  },
};
export const Intake: Story = {
  render: (_args) => (
    <DailyIntakeCard
      consumed={1875}
      macros={{ protein: 140, carbs: 200, fats: 58, fiber: 24 }}
      menu={{ onPress: fn(), accessibilityLabel: 'Daily options' }}
    />
  ),
};
export const IntakeIntuitive: Story = {
  render: (_args) => (
    <DailyIntakeCard
      consumed={1875}
      macros={{ protein: 140, carbs: 200, fats: 58, fiber: 24 }}
      intuitiveMode
    />
  ),
};
export const SummaryLoading: Story = {
  render: (_args) => (
    <View className="gap-4">
      <DailySummaryCardSkeleton nutritionDisplay="11111" withWeeklyAverages />
      <DailySummaryCardSkeleton nutritionDisplay="10000" />
    </View>
  ),
};
export const Headline: Story = {
  render: (_args) => (
    <View className="gap-4">
      <SummaryHeadline value="325" lines={['kcal', 'remaining']} intuitiveMode={false} />
      <SummaryHeadline value="325" lines={['kcal', 'remaining']} intuitiveMode />
    </View>
  ),
};
export const ExerciseGoalHistory: Story = {
  render: (_args) => (
    <ExerciseGoalHistoryCard
      goal={{ ...sampleGoal, effectiveUntil: Date.UTC(2026, 11, 1) } as typeof sampleGoal}
      isLast
    />
  ),
};
export const FullFoodNutrition: Story = {
  render: (_args) => (
    <FoodNutritionSectionCard
      food={{
        name: 'Chicken and rice bowl',
        category: 'Meal',
        calories: 450,
        protein: 53.4,
        carbs: 42,
        fat: 8,
        source: 'local',
      }}
      canEdit
      mode="meal"
      onEditPress={fn()}
      servingSize={400}
      nutritionalData={{ fiber: 4, sugar: 2, saturatedFat: 1.1, sodium: 240, potassium: 350 }}
      isLoadingDetails={false}
      ingredients={sampleIngredients}
      nutritionQuality={{ nutriScore: 'a', ecoScore: 'b', novaGroup: 1 }}
    />
  ),
};
export const FoodNutritionLoading: Story = {
  render: (_args) => (
    <FoodNutritionSectionCard
      food={{
        name: 'Yogurt with berries',
        category: 'Dairy',
        calories: 165,
        protein: 12,
        carbs: 20,
        fat: 4,
        source: 'ai',
      }}
      canEdit
      showIncompleteWarning
      mode="externalProduct"
      nutritionalData={{ fiber: 0, saturatedFat: 0, sodium: 0 }}
      servingSize={150}
      isLoadingDetails
      onTryAnotherSource={fn()}
    />
  ),
};
function IngredientsExample() {
  const [visible, setVisible] = useState(false);
  return (
    <>
      <Button label="Review ingredients" onPress={() => setVisible(true)} />
      <IngredientListModal
        visible={visible}
        onClose={() => setVisible(false)}
        ingredients={sampleIngredients}
      />
    </>
  );
}

export const IngredientList: Story = { render: (_args) => <IngredientsExample /> };
function MealGroupExample() {
  const [selected, setSelected] = useState(false);
  return (
    <MealGroupCard
      name="Chicken and rice bowl"
      calories={450}
      protein={53.4}
      carbs={42}
      fat={8}
      selectionMode
      selected={selected}
      onPress={() => setSelected((value) => !value)}
      onMorePress={fn()}
      timeLabel="12:30"
    />
  );
}

export const MealGroup: Story = { render: (_args) => <MealGroupExample /> };
export const MealHighlights: Story = {
  render: (_args) => (
    <View className="gap-4">
      <MealNutritionHighlightCard
        caption="Lunch, one serving"
        calories={450}
        protein={53.4}
        carbs={42}
        fat={8}
        fiber={4}
        showIngredientsInfo
        ingredients={sampleIngredients}
      />
      <MealNutritionHighlightCard
        caption="Goal difference"
        calories={-120}
        protein={8}
        carbs={-14}
        fat={2}
        signed
      />
    </View>
  ),
};
export const NotesGrid: Story = {
  render: (_args) => (
    <View className="flex-row gap-3">
      <NoteCard note={sampleNote} relativeTime="2 hours ago" onPress={fn()} onMenuPress={fn()} />
      <NoteCard note={sampleNote} relativeTime="Yesterday" onPress={fn()} onMenuPress={fn()} />
    </View>
  ),
};
export const NoteList: Story = {
  render: (_args) => (
    <NoteRow note={sampleNote} relativeTime="2 hours ago" onPress={fn()} onMenuPress={fn()} />
  ),
};
export const NutritionQuality: Story = {
  render: (_args) => (
    <View className="gap-6">
      <NutritionQualityData
        nutriScore="a"
        ecoScore="b"
        novaGroup={1}
        labels={{ organic: true, highProtein: true }}
      />
      <NutritionQualityData nutriScore="d" novaGroup={4} />
    </View>
  ),
};
export const PhysiologicalInsights: Story = {
  render: (_args) => (
    <View className="gap-4">
      <PhysiologicalInsightsCard type="estrogen" label="Estrogen" value="Rising" trend="up" />
      <PhysiologicalInsightsCard
        type="progesterone"
        label="Progesterone"
        value="Low"
        trend="down"
      />
      <PhysiologicalInsightsCard
        type="metabolism"
        label="Metabolism"
        value="Stable"
        trend="stable"
      />
    </View>
  ),
};
export const CardSkinVariants: Story = {
  render: (_args) => (
    <View className="gap-4">
      {(['flat', 'raised', 'hero'] as const).map((variant) => (
        <SkinCard variant={variant} key={variant} onPress={fn()} isPressable>
          <Text className="p-4 text-text-primary">{variant} card</Text>
        </SkinCard>
      ))}
    </View>
  ),
};
