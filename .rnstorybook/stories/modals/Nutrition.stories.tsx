import type { Meta, StoryObj } from '@storybook/react-native';
import { useState } from 'react';
import { View } from 'react-native';
import { action } from 'storybook/actions';

import { FoodEditHost } from '@/components/modals/FoodEditHost';
import { FoodMealDetailsModal } from '@/components/modals/FoodMealDetailsModal';
import { FoodMealTrackingDetailsModal } from '@/components/modals/FoodMealTrackingDetailsModal';
import { FoodNotFoundModal } from '@/components/modals/FoodNotFoundModal';
import { FoodSearchModal } from '@/components/modals/FoodSearchModal';
import { GeneratedMealModal } from '@/components/modals/GeneratedMealModal';
import { IncreasePortionSheet } from '@/components/modals/IncreasePortionSheet';
import { IngredientAmountSheet } from '@/components/modals/IngredientAmountSheet';
import { LogMealModal } from '@/components/modals/LogMealModal';
import { ManageSupplementsModal } from '@/components/modals/ManageSupplementsModal';
import { MealGroupDetailsModal } from '@/components/modals/MealGroupDetailsModal';
import { MealInsightsModal } from '@/components/modals/MealInsightsModal';
import { MealPrepModal } from '@/components/modals/MealPrepModal';
import { type MealReviewDish, MealReviewDishList } from '@/components/modals/MealReviewDishList';
import { type MealReviewFood, MealReviewFoodList } from '@/components/modals/MealReviewFoodList';
import { MoveCopyMealModal } from '@/components/modals/MoveCopyMealModal';
import MyMealsModal from '@/components/modals/MyMealsModal';
import { PlannedMealsModal } from '@/components/modals/PlannedMealsModal';
import { PortionSizesPickerModal } from '@/components/modals/PortionSizesPickerModal';
import { RecentNutritionHistoryModal } from '@/components/modals/RecentNutritionHistoryModal';
import { RetrospectiveNutritionModal } from '@/components/modals/RetrospectiveNutritionModal';
import { SavedForLaterModal } from '@/components/modals/SavedForLaterModal';
import { SaveForLaterPortionModal } from '@/components/modals/SaveForLaterPortionModal';
import { ScaleMealPortionModal } from '@/components/modals/ScaleMealPortionModal';
import { ScannedFoodDetailsModal } from '@/components/modals/ScannedFoodDetailsModal';
import { TrackSavedForLaterFoodMealModal } from '@/components/modals/TrackSavedForLaterFoodMealModal';
import { FoodAmountInput } from '@/components/nutrition/FoodAmountInput';
import type { ResolvedLogEntry } from '@/components/nutrition/foodTypes';
import type Food from '@/database/models/Food';
import type NutritionLog from '@/database/models/NutritionLog';
import type { GeneratedMeal, MealGenerationSession } from '@/hooks/useGenerateMealFromAi';
import type { TrackMealIngredient } from '@/utils/coachAI';
import type { FoodAmountValue } from '@/utils/foodAmountEntry';
import type { Ingredient } from '@/utils/mealIngredients';

import { ModalRecord } from './ModalRecords';
import {
  DAY,
  finishModal,
  finishModalAsync,
  finishModalAsyncWith,
  FOOD_ID,
  modalStory,
  recordModalAsyncWith,
} from './ModalStoryHost';

const meta = { title: 'Modals/Nutrition and meals' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

const ingredients: TrackMealIngredient[] = [
  { name: 'Chicken breast', grams: 120, kcal: 198, carbs: 0, fat: 4.3, protein: 37.2, fiber: 0 },
  { name: 'Cooked rice', grams: 150, kcal: 195, carbs: 42, fat: 0.45, protein: 4.1, fiber: 0.6 },
];
const meal = {
  name: 'Chicken and rice',
  type: 'Lunch',
  calories: 393,
  protein: 41.3,
  carbs: 42,
  fat: 4.75,
  grams: 270,
};
const nutrients = { calories: 195, protein: 4.1, carbs: 42, fat: 0.45, fiber: 0.6, alcohol: 0 };
const totals = { calories: 393, protein: 41.3, carbs: 42, fat: 4.75 };
const sampleIngredient: Ingredient = {
  kind: 'food',
  localId: 'fixture-rice-entry',
  name: 'Cooked rice',
  foodId: FOOD_ID,
  isPerServing: false,
  amount: 150,
  referenceGrams: 150,
  ...nutrients,
};
const reviewFoods: MealReviewFood[] = [
  { name: 'Chicken breast', grams: 120, kcal: 198, source: 'yours' },
  { name: 'Cooked rice', grams: 150, kcal: 195, source: 'estimate' },
];
const reviewDishes: MealReviewDish[] = [
  {
    name: 'Chicken and rice bowl',
    grams: 270,
    kcal: 393,
    source: null,
    positions: [0, 1],
    canChange: true,
    ingredients: reviewFoods,
  },
];

function DiaryEntry({ children }: { children: (entry: ResolvedLogEntry) => React.ReactNode }) {
  return (
    <ModalRecord<Food> table="foods" id={FOOD_ID}>
      {(food) => (
        <ModalRecord<NutritionLog> table="nutrition_logs" id="storybook-food-log">
          {(log) => children({ log, food, nutrients, gramWeight: 150, displayName: 'Cooked rice' })}
        </ModalRecord>
      )}
    </ModalRecord>
  );
}

export const EditExistingFood: Story = modalStory('existing food editor', (close) => (
  <FoodEditHost foodId={FOOD_ID} onClose={close} />
));
export const FoodLogDetails: Story = modalStory('food log details', (close) => (
  <DiaryEntry>
    {(entry) => (
      <FoodMealDetailsModal
        visible
        onClose={close}
        onSaved={finishModal(close, 'Save food log details')}
        entry={{ ...entry, mealType: 'lunch' }}
      />
    )}
  </DiaryEntry>
));
export const FoodTrackingDetails: Story = modalStory('food tracking details', (close) => (
  <ModalRecord<Food> table="foods" id={FOOD_ID}>
    {(food) => (
      <FoodMealTrackingDetailsModal
        visible
        food={food}
        source="local"
        initialMealType="lunch"
        initialDate={DAY}
        initialServingSize={150}
        onClose={close}
        onFoodTracked={finishModal(close, 'Track food')}
        onAddFood={action('Add food')}
      />
    )}
  </ModalRecord>
));
export const FoodNotFound: Story = modalStory('food not found', (close) => (
  <FoodNotFoundModal
    visible
    kind="notFound"
    barcode="8712100325953"
    onClose={close}
    onSearchByName={finishModal(close, 'Search by name')}
    onCreateCustom={finishModal(close, 'Create custom food')}
  />
));
export const FoodNotFoundWithAi: Story = modalStory('food not found with AI', (close) => (
  <FoodNotFoundModal
    visible
    kind="notFound"
    barcode="8712100325953"
    onClose={close}
    onReadLabel={finishModal(close, 'Read label')}
    onSearchByName={finishModal(close, 'Search by name')}
    onCreateCustom={finishModal(close, 'Create custom food')}
  />
));
export const FoodSearch: Story = modalStory('local food search', (close) => (
  <FoodSearchModal
    visible
    initialTab="myFoods"
    initialQuery="rice"
    mealType="lunch"
    logDate={DAY}
    onClose={close}
    onFoodPicked={finishModal(close, 'Pick food')}
    onMealPicked={finishModal(close, 'Pick meal')}
    onCreatePress={action('Create food')}
  />
));

function GeneratedMealExample({ close }: { close: () => void }) {
  const [review, setReview] = useState<GeneratedMeal>({
    name: 'Chicken and rice',
    suggestedName: 'Chicken and rice',
    ingredients,
    edit: {},
  });
  const session: MealGenerationSession = {
    request: {
      description: 'Chicken breast and a bowl of rice',
      tags: ['High protein'],
      photos: [],
    },
    steps: null,
    review,
  };
  return (
    <GeneratedMealModal
      session={session}
      isSaving={false}
      onCancel={close}
      onRegenerate={action('Regenerate meal')}
      onChange={(patch) => {
        action('Change generated meal')(patch);
        setReview((current) => ({ ...current, ...patch }));
      }}
      onSave={finishModalAsyncWith(close, 'Save generated meal', true)}
    />
  );
}

export const GeneratedMealReview: Story = modalStory('generated meal review', (close) => (
  <GeneratedMealExample close={close} />
));
export const GeneratedMealLoading: Story = modalStory('meal generation loading', (close) => (
  <GeneratedMealModal
    session={{
      request: { description: 'Chicken and rice', tags: [], photos: [] },
      review: null,
      steps: [],
    }}
    isSaving={false}
    onCancel={close}
    onRegenerate={action('Regenerate meal')}
    onChange={action('Change generated meal')}
    onSave={recordModalAsyncWith('Save generated meal', false)}
  />
));

export const IncreasePortion: Story = modalStory('increase logged portion', (close) => (
  <DiaryEntry>
    {(entry) => (
      <IncreasePortionSheet
        visible
        entry={entry}
        onClose={close}
        onIncreased={finishModal(close, 'Increase portion')}
      />
    )}
  </DiaryEntry>
));
export const IngredientAmount: Story = modalStory('ingredient amount', (close) => (
  <IngredientAmountSheet
    ingredient={sampleIngredient}
    onClose={close}
    onSave={finishModal(close, 'Save ingredient amount')}
  />
));
export const LogMeal: Story = modalStory('log meal', (close) => (
  <LogMealModal
    visible
    mealName={meal.name}
    ingredients={ingredients}
    initialMealType="lunch"
    initialDate={DAY}
    onClose={close}
    onSubmit={finishModal(close, 'Log meal')}
  />
));
export const Supplements: Story = modalStory('manage supplements', (close) => (
  <ManageSupplementsModal visible onClose={close} />
));
export const MealGroup: Story = modalStory('meal group details', (close) => (
  <DiaryEntry>
    {(entry) => (
      <MealGroupDetailsModal
        visible
        mealName="Chicken and rice"
        entries={[entry]}
        totalNutrients={entry.nutrients}
        onClose={close}
        onSaved={finishModal(close, 'Save meal group')}
      />
    )}
  </DiaryEntry>
));
export const MealInsights: Story = modalStory('meal insights', (close) => (
  <MealInsightsModal
    visible
    mealType="lunch"
    isLoading={false}
    onClose={close}
    onSubmit={action('Submit meal insights')}
  />
));
export const MealInsightsLoading: Story = modalStory('meal insights loading', (close) => (
  <MealInsightsModal
    visible
    mealType="lunch"
    isLoading
    onClose={close}
    onSubmit={action('Submit meal insights')}
  />
));
export const MealPrep: Story = modalStory('meal prep', (close) => (
  <MealPrepModal onClose={close} initialDate={DAY} />
));
export const MealReviewFoods: Story = {
  render: (_args) => (
    <View className="gap-3">
      <MealReviewFoodList
        foods={reviewFoods}
        onEdit={action('Edit review food')}
        intuitiveMode={false}
        disabled={false}
        showTitle
      />
      <MealReviewFoodList
        foods={reviewFoods}
        onEdit={action('Edit review food')}
        intuitiveMode
        disabled
        showTitle
      />
    </View>
  ),
};
function ReviewDishesExample() {
  const [dishes, setDishes] = useState(reviewDishes);
  return (
    <MealReviewDishList
      dishes={dishes}
      onChange={action('Change review dishes')}
      onEdit={action('Edit review dish')}
      onGrams={(positions: number[], grams: number) => {
        action('Adjust dish grams')(positions, grams);
        setDishes((items) => items.map((item) => ({ ...item, grams })));
      }}
      intuitiveMode={false}
      disabled={false}
    />
  );
}

export const MealReviewDishes: Story = { render: (_args) => <ReviewDishesExample /> };
export const MoveMeal: Story = modalStory('move meal', (close) => (
  <MoveCopyMealModal
    visible
    mode="move"
    sourceMealType="lunch"
    sourceDate={DAY}
    sourceTime={DAY}
    onClose={close}
    onConfirm={finishModalAsync(close, 'Move meal')}
  />
));
export const CopyMeal: Story = modalStory('copy meal', (close) => (
  <MoveCopyMealModal
    visible
    mode="copy"
    sourceMealType="lunch"
    sourceDate={DAY}
    sourceTime={DAY}
    onClose={close}
    onConfirm={finishModalAsync(close, 'Copy meal')}
  />
));
export const SavedMeals: Story = modalStory('my meals', (close) => (
  <MyMealsModal visible initialMealType="lunch" onClose={close} />
));
export const PlannedMeals: Story = modalStory('planned meals', (close) => (
  <PlannedMealsModal
    visible
    date="2026-12-20"
    meals={[
      {
        id: 'sample-plan-1',
        recipeId: 'sample-recipe-1',
        name: 'Chicken & rice bowl',
        date: '2026-12-20',
        mealType: 'lunch',
        servings: 1,
        status: 'planned',
      },
      {
        id: 'sample-plan-2',
        recipeId: 'sample-recipe-2',
        name: 'Salmon salad',
        date: '2026-12-20',
        mealType: 'dinner',
        servings: 2,
        status: 'planned',
      },
    ]}
    onClose={close}
    onLog={finishModal(close, 'Log planned meal')}
    onOpenPlanner={finishModal(close, 'Open meal planner')}
  />
));
export const PortionSizesPicker: Story = modalStory('portion sizes picker', (close) => (
  <PortionSizesPickerModal
    visible
    selectedIds={[]}
    onClose={close}
    onConfirm={finishModal(close, 'Confirm portion sizes')}
    ownerType="food"
  />
));
export const RecentNutrition: Story = modalStory('recent nutrition history', (close) => (
  <RecentNutritionHistoryModal
    visible
    onClose={close}
    onFoodClick={finishModal(close, 'Pick recent food')}
    portion100gName="100 g"
  />
));
export const RetrospectiveNutrition: Story = modalStory('retrospective nutrition', (close) => (
  <RetrospectiveNutritionModal
    visible
    targetDate={DAY}
    onClose={close}
    onNutritionEntered={finishModal(close, 'Enter retrospective nutrition')}
  />
));
export const SavedForLater: Story = modalStory('saved for later', (close) => (
  <SavedForLaterModal
    visible
    initialMealType="lunch"
    initialDate={DAY}
    onClose={close}
    onTracked={finishModal(close, 'Track saved meal')}
  />
));
export const SavePortionForLater: Story = modalStory('save portion for later', (close) => (
  <SaveForLaterPortionModal
    visible
    mealType="lunch"
    onClose={close}
    onConfirm={finishModalAsync(close, 'Save portion for later')}
  />
));
export const ScaleMealPortion: Story = modalStory('scale meal portion', (close) => (
  <ScaleMealPortionModal
    visible
    initialTotalGrams={270}
    mealNutrients={{ ...totals, fiber: 0.6 }}
    onClose={close}
    onConfirm={finishModalAsync(close, 'Scale meal portion')}
  />
));
export const ScannedFood: Story = modalStory('scanned food details', (close) => (
  <ScannedFoodDetailsModal
    visible
    barcode="2000000000015"
    onClose={close}
    onAddFood={finishModal(close, 'Add scanned food')}
  />
));

function TrackedAmounts() {
  const [servings, setServings] = useState<FoodAmountValue>({ amount: 1.5 });
  const [mealGrams, setMealGrams] = useState<FoodAmountValue>({ amount: 270 });
  const [foodGrams, setFoodGrams] = useState<FoodAmountValue>({ amount: 150 });
  return (
    <View className="gap-4">
      <FoodAmountInput
        basis="per_serving"
        value={servings}
        onChange={setServings}
        unitLabel="Serving"
        framed
      />
      <FoodAmountInput
        basis="per_100g"
        value={mealGrams}
        onChange={setMealGrams}
        allowVolume={false}
        referenceMealGrams={270}
        roundGrams
        framed
      />
      <FoodAmountInput
        basis="per_100g"
        value={foodGrams}
        onChange={setFoodGrams}
        foodName="Cooked rice"
        productServingSize={100}
        productMeasures={[{ name: 'Bowl', gramWeight: 180 }]}
        showUnitSelector
        allowVolume
        framed
      />
    </View>
  );
}

export const TrackedAmount: Story = { render: (_args) => <TrackedAmounts /> };
export const TrackSavedPortion: Story = modalStory('track saved meal portion', (close) => (
  <TrackSavedForLaterFoodMealModal
    visible
    mode="split"
    sourceMealType="lunch"
    sourceDate={DAY}
    mealName={meal.name}
    {...totals}
    onClose={close}
    onConfirm={finishModalAsync(close, 'Track saved portion')}
  />
));
