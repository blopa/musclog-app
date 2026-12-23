import type { Meta, StoryObj } from '@storybook/react-native';
import { useState } from 'react';
import { View } from 'react-native';
import { fn } from 'storybook/test';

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

import { DAY, FOOD_ID, ModalPreview } from './ModalPreview';
import { ModalRecord } from './ModalRecords';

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

export const EditExistingFood: Story = {
  render: (_args) => (
    <ModalPreview label="existing food editor">
      {(close) => <FoodEditHost foodId={FOOD_ID} onClose={close} />}
    </ModalPreview>
  ),
};
export const FoodLogDetails: Story = {
  render: (_args) => (
    <ModalPreview label="food log details">
      {(close) => (
        <DiaryEntry>
          {(entry) => (
            <FoodMealDetailsModal
              visible
              onClose={close}
              onSaved={fn(close)}
              entry={{ ...entry, mealType: 'lunch' }}
            />
          )}
        </DiaryEntry>
      )}
    </ModalPreview>
  ),
};
export const FoodTrackingDetails: Story = {
  render: (_args) => (
    <ModalPreview label="food tracking details">
      {(close) => (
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
              onFoodTracked={fn(close)}
              onAddFood={fn()}
            />
          )}
        </ModalRecord>
      )}
    </ModalPreview>
  ),
};
export const FoodNotFound: Story = {
  render: (_args) => (
    <ModalPreview label="food not found">
      {(close) => (
        <FoodNotFoundModal
          visible
          isAiEnabled={false}
          onClose={close}
          onSearchAgain={fn(close)}
          onCreateCustom={fn(close)}
        />
      )}
    </ModalPreview>
  ),
};
export const FoodNotFoundWithAi: Story = {
  render: (_args) => (
    <ModalPreview label="food not found with AI">
      {(close) => (
        <FoodNotFoundModal
          visible
          isAiEnabled
          onClose={close}
          onTryAiScan={fn(close)}
          onSearchAgain={fn(close)}
          onCreateCustom={fn(close)}
        />
      )}
    </ModalPreview>
  ),
};
export const FoodSearch: Story = {
  render: (_args) => (
    <ModalPreview label="local food search">
      {(close) => (
        <FoodSearchModal
          visible
          initialTab="myFoods"
          initialQuery="rice"
          mealType="lunch"
          logDate={DAY}
          onClose={close}
          onFoodPicked={fn(close)}
          onMealPicked={fn(close)}
          onCreatePress={fn()}
        />
      )}
    </ModalPreview>
  ),
};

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
      onRegenerate={fn()}
      onChange={fn((patch) => setReview((current) => ({ ...current, ...patch })))}
      onSave={fn(async () => {
        close();
        return true;
      })}
    />
  );
}

export const GeneratedMealReview: Story = {
  render: (_args) => (
    <ModalPreview label="generated meal review">
      {(close) => <GeneratedMealExample close={close} />}
    </ModalPreview>
  ),
};
export const GeneratedMealLoading: Story = {
  render: (_args) => (
    <ModalPreview label="meal generation loading">
      {(close) => (
        <GeneratedMealModal
          session={{
            request: { description: 'Chicken and rice', tags: [], photos: [] },
            review: null,
            steps: [],
          }}
          isSaving={false}
          onCancel={close}
          onRegenerate={fn()}
          onChange={fn()}
          onSave={fn(async () => false)}
        />
      )}
    </ModalPreview>
  ),
};

export const IncreasePortion: Story = {
  render: (_args) => (
    <ModalPreview label="increase logged portion">
      {(close) => (
        <DiaryEntry>
          {(entry) => (
            <IncreasePortionSheet visible entry={entry} onClose={close} onIncreased={fn(close)} />
          )}
        </DiaryEntry>
      )}
    </ModalPreview>
  ),
};
export const IngredientAmount: Story = {
  render: (_args) => (
    <ModalPreview label="ingredient amount">
      {(close) => (
        <IngredientAmountSheet ingredient={sampleIngredient} onClose={close} onSave={fn(close)} />
      )}
    </ModalPreview>
  ),
};
export const LogMeal: Story = {
  render: (_args) => (
    <ModalPreview label="log meal">
      {(close) => (
        <LogMealModal
          visible
          meal={meal}
          ingredients={ingredients}
          initialMealType="lunch"
          initialDate={DAY}
          onClose={close}
          onLogMeal={fn(close)}
        />
      )}
    </ModalPreview>
  ),
};
export const Supplements: Story = {
  render: (_args) => (
    <ModalPreview label="manage supplements">
      {(close) => <ManageSupplementsModal visible onClose={close} />}
    </ModalPreview>
  ),
};
export const MealGroup: Story = {
  render: (_args) => (
    <ModalPreview label="meal group details">
      {(close) => (
        <DiaryEntry>
          {(entry) => (
            <MealGroupDetailsModal
              visible
              mealName="Chicken and rice"
              entries={[entry]}
              totalNutrients={entry.nutrients}
              onClose={close}
              onSaved={fn(close)}
            />
          )}
        </DiaryEntry>
      )}
    </ModalPreview>
  ),
};
export const MealInsights: Story = {
  render: (_args) => (
    <ModalPreview label="meal insights">
      {(close) => (
        <MealInsightsModal
          visible
          mealType="lunch"
          isLoading={false}
          onClose={close}
          onSubmit={fn()}
        />
      )}
    </ModalPreview>
  ),
};
export const MealInsightsLoading: Story = {
  render: (_args) => (
    <ModalPreview label="meal insights loading">
      {(close) => (
        <MealInsightsModal visible mealType="lunch" isLoading onClose={close} onSubmit={fn()} />
      )}
    </ModalPreview>
  ),
};
export const MealPrep: Story = {
  render: (_args) => (
    <ModalPreview label="meal prep">
      {(close) => <MealPrepModal onClose={close} initialDate={DAY} />}
    </ModalPreview>
  ),
};
export const MealReviewFoods: Story = {
  render: (_args) => (
    <View className="gap-3">
      <MealReviewFoodList
        foods={reviewFoods}
        onEdit={fn()}
        intuitiveMode={false}
        disabled={false}
        showTitle
      />
      <MealReviewFoodList foods={reviewFoods} onEdit={fn()} intuitiveMode disabled showTitle />
    </View>
  ),
};
function ReviewDishesExample() {
  const [dishes, setDishes] = useState(reviewDishes);
  return (
    <MealReviewDishList
      dishes={dishes}
      onChange={fn()}
      onEdit={fn()}
      onGrams={fn((_positions: number[], grams: number) =>
        setDishes((items) => items.map((item) => ({ ...item, grams })))
      )}
      intuitiveMode={false}
      disabled={false}
    />
  );
}

export const MealReviewDishes: Story = { render: (_args) => <ReviewDishesExample /> };
export const MoveMeal: Story = {
  render: (_args) => (
    <ModalPreview label="move meal">
      {(close) => (
        <MoveCopyMealModal
          visible
          mode="move"
          sourceMealType="lunch"
          sourceDate={DAY}
          sourceTime={DAY}
          onClose={close}
          onConfirm={fn(async () => close())}
        />
      )}
    </ModalPreview>
  ),
};
export const CopyMeal: Story = {
  render: (_args) => (
    <ModalPreview label="copy meal">
      {(close) => (
        <MoveCopyMealModal
          visible
          mode="copy"
          sourceMealType="lunch"
          sourceDate={DAY}
          sourceTime={DAY}
          onClose={close}
          onConfirm={fn(async () => close())}
        />
      )}
    </ModalPreview>
  ),
};
export const SavedMeals: Story = {
  render: (_args) => (
    <ModalPreview label="my meals">
      {(close) => <MyMealsModal visible initialMealType="lunch" onClose={close} />}
    </ModalPreview>
  ),
};
export const PlannedMeals: Story = {
  render: (_args) => (
    <ModalPreview label="planned meals">
      {(close) => (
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
          onLog={fn(close)}
          onOpenPlanner={fn(close)}
        />
      )}
    </ModalPreview>
  ),
};
export const PortionSizesPicker: Story = {
  render: (_args) => (
    <ModalPreview label="portion sizes picker">
      {(close) => (
        <PortionSizesPickerModal
          visible
          selectedIds={[]}
          onClose={close}
          onConfirm={fn(close)}
          ownerType="food"
        />
      )}
    </ModalPreview>
  ),
};
export const RecentNutrition: Story = {
  render: (_args) => (
    <ModalPreview label="recent nutrition history">
      {(close) => (
        <RecentNutritionHistoryModal
          visible
          onClose={close}
          onFoodClick={fn(close)}
          portion100gName="100 g"
        />
      )}
    </ModalPreview>
  ),
};
export const RetrospectiveNutrition: Story = {
  render: (_args) => (
    <ModalPreview label="retrospective nutrition">
      {(close) => (
        <RetrospectiveNutritionModal
          visible
          targetDate={DAY}
          onClose={close}
          onNutritionEntered={fn(close)}
        />
      )}
    </ModalPreview>
  ),
};
export const SavedForLater: Story = {
  render: (_args) => (
    <ModalPreview label="saved for later">
      {(close) => (
        <SavedForLaterModal
          visible
          initialMealType="lunch"
          initialDate={DAY}
          onClose={close}
          onTracked={fn(close)}
        />
      )}
    </ModalPreview>
  ),
};
export const SavePortionForLater: Story = {
  render: (_args) => (
    <ModalPreview label="save portion for later">
      {(close) => (
        <SaveForLaterPortionModal
          visible
          mealType="lunch"
          onClose={close}
          onConfirm={fn(async () => close())}
        />
      )}
    </ModalPreview>
  ),
};
export const ScaleMealPortion: Story = {
  render: (_args) => (
    <ModalPreview label="scale meal portion">
      {(close) => (
        <ScaleMealPortionModal
          visible
          initialTotalGrams={270}
          mealNutrients={{ ...totals, fiber: 0.6 }}
          onClose={close}
          onConfirm={fn(async () => close())}
        />
      )}
    </ModalPreview>
  ),
};
export const ScannedFood: Story = {
  render: (_args) => (
    <ModalPreview label="scanned food details">
      {(close) => (
        <ScannedFoodDetailsModal
          visible
          barcode="2000000000015"
          onClose={close}
          onAddFood={fn(close)}
        />
      )}
    </ModalPreview>
  ),
};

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
export const TrackSavedPortion: Story = {
  render: (_args) => (
    <ModalPreview label="track saved meal portion">
      {(close) => (
        <TrackSavedForLaterFoodMealModal
          visible
          mode="split"
          sourceMealType="lunch"
          sourceDate={DAY}
          mealName={meal.name}
          {...totals}
          onClose={close}
          onConfirm={fn(async () => close())}
        />
      )}
    </ModalPreview>
  ),
};
