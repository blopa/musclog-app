import type { Meta, StoryObj } from '@storybook/react-native';
import { CookingPot, Plus } from 'lucide-react-native';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { fn } from 'storybook/test';

import { sampleDate, sampleDateIso, sampleMeal } from '@/.rnstorybook/fixtures/cardNutritionData';
import {
  previewBatch,
  previewBudget,
  previewCook,
  previewExternalPlan,
  previewIngredients,
  previewMealNutrients,
  previewReservation,
  previewShoppingItems,
} from '@/.rnstorybook/fixtures/mealPrepPreviewData';
import { BatchesTab } from '@/components/nutrition/mealPrep/BatchesTab';
import { BudgetSummary } from '@/components/nutrition/mealPrep/BudgetSummary';
import { CooksTab } from '@/components/nutrition/mealPrep/CooksTab';
import { ExternalMealPlanChecking } from '@/components/nutrition/mealPrep/ExternalMealPlanChecking';
import { ExternalMealPlanReview } from '@/components/nutrition/mealPrep/ExternalMealPlanReview';
import { MealPlanningEntry } from '@/components/nutrition/mealPrep/MealPlanningEntry';
import {
  IngredientsPreview,
  NoteField,
  QuantityStepper,
  RecipeField,
} from '@/components/nutrition/mealPrep/MealPrepFields';
import type { PrepTab } from '@/components/nutrition/mealPrep/MealPrepForms';
import { MealPrepMacroTiles } from '@/components/nutrition/mealPrep/MealPrepMacroTiles';
import {
  PrepDate,
  PrepEmpty,
  PrepItemCard,
  PrepMealTypes,
  PrepNote,
  PrepSection,
  WeekNavigator,
} from '@/components/nutrition/mealPrep/mealPrepUi';
import { PlannedMealsCard } from '@/components/nutrition/mealPrep/PlannedMealsCard';
import { PlanTab } from '@/components/nutrition/mealPrep/PlanTab';
import { PrepNavigation } from '@/components/nutrition/mealPrep/PrepNavigation';
import { ShoppingTab } from '@/components/nutrition/mealPrep/ShoppingTab';
import type { MealType } from '@/database/models/NutritionLog';
import { summarizeMealPlan } from '@/utils/mealPlanSummary';

const meta = { title: 'Nutrition/Meal preparation' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

export const Batches: Story = {
  render: (_args) => <BatchesTab batches={[previewBatch]} onLog={fn()} onMenu={fn()} />,
};
export const EmptyBatches: Story = {
  render: (_args) => <BatchesTab batches={[]} onLog={fn()} onMenu={fn()} />,
};
export const Budget: Story = {
  render: (_args) => <BudgetSummary sum={90} current={previewBudget} intuitiveEatingMode={false} />,
};
export const BudgetIntuitive: Story = {
  render: (_args) => <BudgetSummary sum={90} current={previewBudget} intuitiveEatingMode />,
};
export const CookPlans: Story = {
  render: (_args) => (
    <CooksTab cooks={[previewCook]} onCooked={fn()} onMenu={fn()} onShopping={fn()} />
  ),
};
export const CheckingImportedPlan: Story = {
  render: (_args) => (
    <ExternalMealPlanChecking
      summary={summarizeMealPlan(previewExternalPlan)}
      progress={{ checked: 1, total: 2 }}
    />
  ),
};
export const ReviewImportedPlan: Story = {
  render: (_args) => (
    <ExternalMealPlanReview
      plan={previewExternalPlan}
      startDate={sampleDate}
      localFoods={new Map()}
      onChangeIngredient={fn()}
    />
  ),
};
export const PlanningEntry: Story = { render: (_args) => <MealPlanningEntry onPress={fn()} /> };
function QuantityExample() {
  const [quantity, setQuantity] = useState(2);
  return (
    <QuantityStepper
      label="Servings"
      value={quantity}
      onChange={setQuantity}
      min={0.5}
      step={0.5}
      max={8}
      unit="servings"
    />
  );
}

export const Quantity: Story = { render: (_args) => <QuantityExample /> };
function NoteExample() {
  const [note, setNote] = useState('Keep dressing separate until serving.');
  return <NoteField value={note} onChange={setNote} />;
}

export const PreparationNote: Story = { render: (_args) => <NoteExample /> };
export const Ingredients: Story = {
  render: (_args) => <IngredientsPreview lines={previewIngredients} factor={1.5} />,
};
function RecipeFieldExample() {
  const [recipe, setRecipe] = useState(sampleMeal.id);
  return <RecipeField meals={[sampleMeal]} recipeId={recipe} onChange={setRecipe} />;
}

export const Recipe: Story = { render: (_args) => <RecipeFieldExample /> };
export const MacroTiles: Story = {
  render: (_args) => (
    <View className="gap-4">
      <MealPrepMacroTiles values={previewMealNutrients} />
      <MealPrepMacroTiles values={previewMealNutrients} compact />
      <MealPrepMacroTiles />
    </View>
  ),
};
export const NoteVariants: Story = {
  render: (_args) => (
    <View className="gap-4">
      <PrepNote>Portions are ready to log.</PrepNote>
      <PrepNote tone="warning">Only one serving remains.</PrepNote>
      <PrepNote tone="error">This batch could not be saved.</PrepNote>
    </View>
  ),
};
export const Section: Story = {
  render: (_args) => (
    <PrepSection title="Upcoming meals" action={{ label: 'Add plan', icon: Plus, onPress: fn() }}>
      <Text className="text-text-primary">Chicken bowl · Lunch</Text>
    </PrepSection>
  ),
};
export const EmptyPlan: Story = {
  render: (_args) => (
    <PrepEmpty
      icon={CookingPot}
      title="Nothing cooked yet"
      description="Plan a recipe, then create a batch."
    />
  ),
};
export const PrepCard: Story = {
  render: (_args) => (
    <PrepItemCard
      icon={CookingPot}
      title="Chicken and rice bowl"
      subtitle="4 servings · 2.5 remaining"
      menuLabel="Batch options"
      onMenuPress={fn()}
    >
      <PrepNote>Prepared today.</PrepNote>
    </PrepItemCard>
  ),
};
function WeekExample() {
  const [start, setStart] = useState(sampleDateIso);
  return <WeekNavigator start={start} onChange={setStart} />;
}

export const WeekSelection: Story = { render: (_args) => <WeekExample /> };
function DateExample() {
  const [date, setDate] = useState(sampleDateIso);
  return <PrepDate label="Preparation date" date={date} onChange={setDate} />;
}

export const PreparationDate: Story = { render: (_args) => <DateExample /> };
function MealTypesExample() {
  const [mealType, setMealType] = useState<MealType>('lunch');
  return <PrepMealTypes value={mealType} onChange={setMealType} />;
}

export const MealSlot: Story = { render: (_args) => <MealTypesExample /> };
export const PlannedMeals: Story = {
  render: (_args) => <PlannedMealsCard date={sampleDateIso} count={2} onPress={fn()} />,
};
function PlanExample({ enabled = true }: { enabled?: boolean }) {
  const [start, setStart] = useState(sampleDateIso);
  return (
    <PlanTab
      start={start}
      onStartChange={setStart}
      plans={[previewReservation]}
      enabled={enabled}
      onLog={fn()}
      onMenu={fn()}
    />
  );
}

export const WeeklyPlan: Story = { render: (_args) => <PlanExample /> };
export const PausedPlan: Story = { render: (_args) => <PlanExample enabled={false} /> };
function TabsExample() {
  const [tab, setTab] = useState<PrepTab>('plan');
  return <PrepNavigation value={tab} onChange={setTab} />;
}

export const PlannerNavigation: Story = { render: (_args) => <TabsExample /> };
function ShoppingExample({
  loading = false,
  failed = false,
}: {
  loading?: boolean;
  failed?: boolean;
}) {
  const [items, setItems] = useState(previewShoppingItems);
  const [selected, setSelected] = useState<string[] | null>(null);
  return (
    <ShoppingTab
      cooks={[previewCook]}
      selectedCooks={selected}
      onToggleCook={(id) =>
        setSelected((value) => (value?.includes(id) ? value.filter((x) => x !== id) : [id]))
      }
      onAllCooks={() => setSelected(null)}
      items={items}
      loading={loading}
      failed={failed}
      onRetry={fn()}
      onToggleItem={(item) =>
        setItems((value) =>
          value.map((row) => (row.id === item.id ? { ...row, checked: !row.checked } : row))
        )
      }
      onEditItem={fn()}
      onMenu={fn()}
    />
  );
}

export const ShoppingList: Story = { render: (_args) => <ShoppingExample /> };
export const ShoppingListLoading: Story = { render: (_args) => <ShoppingExample loading /> };
export const ShoppingListError: Story = { render: (_args) => <ShoppingExample failed /> };
