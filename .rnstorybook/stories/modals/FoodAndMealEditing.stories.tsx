import type { Meta, StoryObj } from '@storybook/react-native';
import { useState } from 'react';
import { action } from 'storybook/actions';

import { AddFoodItemToMealModal as AddFoodItemToMealComponent } from '@/components/modals/AddFoodItemToMealModal';
import { AddFoodModal as AddFoodComponent } from '@/components/modals/AddFoodModal';
import { AddMealModal as AddMealComponent } from '@/components/modals/AddMealModal';
import { AdjustBatchPortionSheet as AdjustBatchPortionComponent } from '@/components/modals/AdjustBatchPortionSheet';
import { BarcodeCameraModal as BarcodeCameraComponent } from '@/components/modals/BarcodeCameraModal';
import { BarcodeTextSearchSheet as BarcodeTextSearchComponent } from '@/components/modals/BarcodeTextSearchSheet';
import { CombineIntoMealModal as CombineIntoMealComponent } from '@/components/modals/CombineIntoMealModal';
import { CopyDayFromHistoryModal as CopyDayFromHistoryComponent } from '@/components/modals/CopyDayFromHistoryModal';
import CreateCustomFoodComponent from '@/components/modals/CreateCustomFoodModal';
import { CreateFoodPortionModal as CreateFoodPortionComponent } from '@/components/modals/CreateFoodPortionModal';
import { CreateMealModal as CreateMealComponent } from '@/components/modals/CreateMealModal';
import { DraftIngredientDetailsModal as DraftIngredientDetailsComponent } from '@/components/modals/DraftIngredientDetailsModal';
import EditFoodComponent from '@/components/modals/EditFoodModal';
import { ExternalFoodLogModal as ExternalFoodLogComponent } from '@/components/modals/ExternalFoodLogModal';
import { ExternalMealPlanModal as ExternalMealPlanComponent } from '@/components/modals/ExternalMealPlanModal';
import type { FoodEditSource } from '@/utils/foodEditForm';
import type { IngredientDraft } from '@/utils/ingredientDraft';

import { finishModal, finishModalAsync, modalStory } from './ModalStoryHost';

const meta = { title: 'Modals/Food and meal editing' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

export const AddFoodItemToMealModal: Story = modalStory('add meal ingredients', (onClose) => (
  <AddFoodItemToMealComponent
    visible
    onClose={onClose}
    onAddFoods={finishModal(onClose, 'Add foods')}
    onAddRecipes={finishModal(onClose, 'Add recipes')}
  />
));

export const AddFoodModal: Story = modalStory('add food', (onClose) => (
  <AddFoodComponent
    visible
    onClose={onClose}
    preselectedMealType="lunch"
    isAiEnabled
    hasSavedMeals
    onAiCameraPress={action('Open sample AI camera')}
    onScanBarcodePress={action('Open sample barcode scanner')}
    onSearchFoodPress={action('Search foods')}
    onCreateCustomFoodPress={action('Create food')}
    onTrackCustomMealPress={action('Track custom meal')}
    onQuickTrackMealPress={action('Quick meal')}
    onTrackWithExternalAiPress={action('External AI handoff')}
    onTrackFromSavedPress={action('Saved foods')}
    onTrackFromPrepPress={action('Meal prep')}
    onOpenPlannerPress={action('Open planner')}
    onMyMealsPress={action('My meals')}
  />
));

export const AddFoodMoreOptions: Story = modalStory('more food tracking methods', (onClose) => (
  <AddFoodComponent
    visible
    onClose={onClose}
    view={{ kind: 'more', shown: ['scan', 'search', 'myMeals'] }}
    isAiEnabled
    hasSavedMeals
    onAiCameraPress={action('Open sample AI camera')}
    onScanBarcodePress={action('Open sample barcode scanner')}
    onSearchFoodPress={action('Search foods')}
    onCreateCustomFoodPress={action('Create food')}
    onTrackCustomMealPress={action('Track custom meal')}
    onQuickTrackMealPress={action('Quick meal')}
    onTrackWithExternalAiPress={action('External AI handoff')}
    onTrackFromSavedPress={action('Saved foods')}
    onTrackFromPrepPress={action('Meal prep')}
    onOpenPlannerPress={action('Open planner')}
    onMyMealsPress={action('My meals')}
  />
));

export const AddFoodWithoutAI: Story = modalStory('manual food logging', (onClose) => (
  <AddFoodComponent
    visible
    onClose={onClose}
    isAiEnabled={false}
    preselectedMealType="breakfast"
    lockMealType
    onSearchFoodPress={action('Search foods')}
    onCreateCustomFoodPress={action('Create food')}
    onScanBarcodePress={action('Open sample barcode scanner')}
  />
));

export const AddMealModal: Story = modalStory('add meal', (onClose) => (
  <AddMealComponent
    visible
    onClose={onClose}
    onCreateMeal={finishModal(onClose, 'Create meal')}
    onGenerateMealAI={action('Generate meal')}
    onManageCategories={action('Manage categories')}
    onImportFromPhone={action('Import from phone')}
  />
));

export const AdjustBatchPortionSheet: Story = modalStory('adjust batch serving', (onClose) => (
  <AdjustBatchPortionComponent
    initialServings={0.75}
    onClose={onClose}
    onSave={finishModalAsync(onClose, 'Save batch amount')}
  />
));

export const BarcodeCameraModal: Story = modalStory('camera permission state', (onClose) => (
  <BarcodeCameraComponent
    visible
    onClose={onClose}
    permissionGranted={false}
    showBarcodeTextSearch
    onRequestPermission={action('Camera permission requested (fixture only)')}
    onBarcodeScanned={action('Sample barcode scanned')}
  />
));

function BarcodeSearchExample({ onClose }: { onClose: () => void }) {
  const [value, setValue] = useState('3017620425035');
  return (
    <BarcodeTextSearchComponent
      visible
      value={value}
      onChangeText={setValue}
      onClose={onClose}
      onSubmit={() => finishModal(onClose, 'Search barcode')(value)}
    />
  );
}

export const BarcodeTextSearchSheet: Story = modalStory('barcode text search', (onClose) => (
  <BarcodeSearchExample onClose={onClose} />
));

export const CombineIntoMealModal: Story = modalStory('combine ingredients', (onClose) => (
  <CombineIntoMealComponent
    visible
    initialMealType="lunch"
    itemCount={3}
    onClose={onClose}
    onConfirm={finishModalAsync(onClose, 'Combine into meal')}
  />
));

export const CopyDayFromHistoryModal: Story = modalStory('copy meals from history', (onClose) => (
  <CopyDayFromHistoryComponent
    visible
    targetDate={new Date()}
    initialSourceDate={new Date(Date.now() - 86400000)}
    targetDayItemCount={2}
    onClose={onClose}
    onConfirm={finishModalAsync(onClose, 'Copy selected logs')}
  />
));

export const CreateCustomFoodModal: Story = modalStory('create food', (onClose) => (
  <CreateCustomFoodComponent
    visible
    initialName="Homemade roasted chickpeas"
    initialMealType="snack"
    isAiEnabled={false}
    onClose={onClose}
    onSave={finishModal(onClose, 'Save custom food')}
  />
));

export const CreateFoodPortionModal: Story = modalStory('create food portion', (onClose) => (
  <CreateFoodPortionComponent
    visible
    onClose={onClose}
    onCreatePortion={finishModal(onClose, 'Save food portion')}
  />
));

export const CreateMealModal: Story = modalStory('create recipe', (onClose) => (
  <CreateMealComponent
    visible
    initialName="Chicken and rice bowl"
    initialMealType="lunch"
    onClose={onClose}
    onSave={finishModal(onClose, 'Save recipe')}
    onFirstMealCreated={action('First meal created')}
  />
));

export const CreateQuickMeal: Story = modalStory('create quick meal', (onClose) => (
  <CreateMealComponent
    visible
    mode="quickTrack"
    initialName="Afternoon snack"
    initialMealType="snack"
    onClose={onClose}
    onTracked={finishModal(onClose, 'Track quick meal')}
  />
));

const ingredient: IngredientDraft<string> = {
  name: 'Crispy chicken breast',
  grams: 150,
  origin: null,
  sourceLabel: 'Sample estimate',
  nutritionPer100g: { calories: 252.67, protein: 20, carbs: 12, fat: 14, fiber: 0.67 },
  microsPer100g: { sodium: 0.4, zinc: 2 },
};

export const DraftIngredientDetailsModal: Story = modalStory(
  'draft ingredient details',
  (onClose) => (
    <DraftIngredientDetailsComponent
      initial={ingredient}
      gramsRange={[1, 5000]}
      maxNameLength={100}
      mealType="lunch"
      searchQuery="chicken"
      onClose={onClose}
      onApply={finishModal(onClose, 'Apply ingredient changes')}
      onRemove={finishModal(onClose, 'Remove ingredient')}
      onReplace={(draft, pick) => {
        action('Replace ingredient')(pick.id, pick.name);
        return {
          ...draft,
          name: pick.name,
          origin: pick.id,
          sourceLabel: 'Selected food',
          nutritionPer100g: {
            calories: pick.calories ?? 0,
            protein: pick.protein ?? 0,
            carbs: pick.carbs ?? 0,
            fat: pick.fat ?? 0,
            fiber: pick.fiber ?? 0,
          },
        };
      }}
    />
  )
);

const draftFood: FoodEditSource = {
  name: ingredient.name,
  brand: undefined,
  description: 'Synthetic data for a draft ingredient',
  barcode: undefined,
  imageUrl: undefined,
  isFavorite: false,
  calories: ingredient.nutritionPer100g.calories,
  protein: ingredient.nutritionPer100g.protein,
  carbs: ingredient.nutritionPer100g.carbs,
  fat: ingredient.nutritionPer100g.fat,
  fiber: ingredient.nutritionPer100g.fiber,
  micros: ingredient.microsPer100g,
};

export const EditFoodModal: Story = modalStory('edit draft nutrition', (onClose) => (
  <EditFoodComponent
    mode="draft"
    visible
    food={draftFood}
    maxNameLength={100}
    onClose={onClose}
    onSaveDraft={finishModal(onClose, 'Save edited draft nutrition')}
  />
));

const foodLog = {
  key: 1,
  text: JSON.stringify({
    schema: 'musclog-food-log',
    version: 1,
    mealType: 'lunch',
    mealName: 'Chicken and rice',
    foods: [
      {
        name: 'Crispy chicken breast',
        grams: 150,
        calories: 375,
        protein: 30,
        carbs: 18,
        fat: 21,
        fiber: 1,
      },
      { name: 'Cooked rice', grams: 180, calories: 234, protein: 5, carbs: 50, fat: 0.5, fiber: 1 },
      {
        name: 'Steamed broccoli',
        grams: 100,
        calories: 35,
        protein: 2.4,
        carbs: 7,
        fat: 0.4,
        fiber: 3.3,
      },
    ],
  }),
};

export const ExternalFoodLogModal: Story = modalStory('external food log review', (onClose) => (
  <ExternalFoodLogComponent
    visible
    logDate={new Date()}
    incoming={foodLog}
    onClose={onClose}
    onLogged={finishModal(onClose, 'Create sample food log')}
  />
));

export const ExternalFoodLogInstructions: Story = modalStory(
  'external food log instructions',
  (onClose) => (
    <ExternalFoodLogComponent
      visible
      logDate={new Date()}
      onClose={onClose}
      onLogged={action('Log sample foods')}
    />
  )
);

const mealPlan = {
  key: 1,
  text: JSON.stringify({
    schema: 'musclog-meal-plan',
    version: 1,
    name: 'Two weekday lunches',
    recipes: [
      {
        id: 'chicken-rice',
        name: 'Chicken and rice bowl',
        servings: 2,
        instructions: 'Cook rice and steam the broccoli. Divide into two portions.',
        ingredients: [
          {
            name: 'Chicken breast',
            grams: 300,
            source: 'ai',
            externalId: null,
            nutritionPer100g: { calories: 165, protein: 31, carbs: 0, fat: 3.6, fiber: 0 },
          },
          {
            name: 'Cooked rice',
            grams: 360,
            source: 'ai',
            externalId: null,
            nutritionPer100g: { calories: 130, protein: 2.7, carbs: 28, fat: 0.3, fiber: 0.4 },
          },
          {
            name: 'Broccoli',
            grams: 200,
            source: 'ai',
            externalId: null,
            nutritionPer100g: { calories: 35, protein: 2.4, carbs: 7, fat: 0.4, fiber: 3.3 },
          },
        ],
      },
    ],
    meals: [
      { day: 1, mealType: 'lunch', recipeId: 'chicken-rice', servings: 1 },
      { day: 2, mealType: 'lunch', recipeId: 'chicken-rice', servings: 1 },
    ],
  }),
};

export const ExternalMealPlanModal: Story = modalStory('external meal plan review', (onClose) => (
  <ExternalMealPlanComponent
    visible
    incoming={mealPlan}
    onClose={onClose}
    onCreated={finishModal(onClose, 'Create sample meal plan')}
  />
));

export const ExternalMealPlanInstructions: Story = modalStory('external meal plan', (onClose) => (
  <ExternalMealPlanComponent visible onClose={onClose} />
));
