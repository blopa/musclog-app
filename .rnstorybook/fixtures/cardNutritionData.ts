import type { MealIngredient } from '@/components/cards/IngredientListModal';
import type { MealGroup, ResolvedLogEntry } from '@/components/nutrition/foodTypes';
import type ExerciseGoal from '@/database/models/ExerciseGoal';
import type Food from '@/database/models/Food';
import type FoodPortion from '@/database/models/FoodPortion';
import type Meal from '@/database/models/Meal';
import type Note from '@/database/models/Note';
import type NutritionLog from '@/database/models/NutritionLog';
import { BLANK_FOOD } from '@/utils/foodFormFields';

// UI-only projections of models. No Watermelon collection, database adapter or
// writer methods are created; interactive persistence is supplied by preview-only services.
export const sampleDate = new Date(2026, 11, 23, 12, 30);
export const sampleDateIso = '2026-12-23';
const previousDate = new Date(2026, 10, 20).getTime();

export const sampleGoal = {
  id: 'preview-goal',
  exerciseId: 'storybook-exercise-bench',
  exerciseNameSnapshot: 'Barbell bench press',
  goalType: '1rm',
  targetWeight: 100,
  baseline1rm: 80,
  targetSessionsPerWeek: 3,
  targetDate: '2027-03-01',
  createdAt: previousDate,
  effectiveUntil: null,
  isActive: true,
} as ExerciseGoal;

export const sampleNote = {
  id: 'preview-note',
  title: 'Meal prep for the week',
  body: 'Prepare two portions of chicken and rice. Keep dressing separate and add vegetables before serving.',
} as Note;

export const sampleMacros = { calories: 165, protein: 31, carbs: 0, fat: 4, fiber: 0 };
const nutrientsFor = (factor: number) => ({
  calories: sampleMacros.calories * factor,
  protein: sampleMacros.protein * factor,
  carbs: sampleMacros.carbs * factor,
  fat: sampleMacros.fat * factor,
  fiber: sampleMacros.fiber * factor,
});

export const sampleFood = {
  id: 'storybook-food-chicken',
  name: 'Roasted chicken breast',
  brand: 'Musclog example foods',
  description: 'Skinless, oven-roasted',
  ...sampleMacros,
  gramsPerMl: undefined,
  isFavorite: true,
  isAiGenerated: false,
  createdAt: previousDate,
  updatedAt: previousDate,
  resolvedNutritionBasis: 'per_100g',
  getNutrientsForAmount: (grams: number) => nutrientsFor(grams / 100),
  getNutrientsForServingCount: (servings: number) => nutrientsFor(servings),
} as unknown as Food;
export const sampleMeal = {
  id: 'storybook-meal',
  name: 'Chicken and rice bowl',
  nutritionBasis: 'per_serving',
  resolvedNutritionBasis: 'per_serving',
  recipeServingsCount: 2,
  isFavorite: true,
  description: 'Roasted chicken, rice, carrots and broccoli',
} as Meal;

export const sampleFoodPortions = [
  { id: 'preview-portion-100', name: '100 g', gramWeight: 100, icon: 'scale' },
  { id: 'preview-portion-cup', name: 'Cup', gramWeight: 140, icon: 'cup' },
] as FoodPortion[];

export const sampleFoodForm = {
  ...BLANK_FOOD,
  foodName: sampleFood.name,
  brand: sampleFood.brand ?? '',
  description: sampleFood.description ?? '',
  calories: '165',
  protein: '31',
  carbs: '0',
  fat: '4',
  fiber: '0',
  selectedPortionIds: [sampleFoodPortions[0].id],
};

export const sampleIngredients: MealIngredient[] = [
  { name: 'Roasted chicken breast', kcal: 248, protein: 47, carbs: 0, fat: 6, grams: 150 },
  { name: 'Brown rice', kcal: 167, protein: 4, carbs: 35, fat: 1.5, grams: 150 },
  { name: 'Steamed broccoli', kcal: 35, protein: 2.4, carbs: 7, fat: 0.4, grams: 100 },
];

export const sampleDiaryEntry: ResolvedLogEntry = {
  log: {
    id: 'preview-food-log',
    type: 'lunch',
    foodId: sampleFood.id,
    amount: 150,
    date: sampleDate.getTime(),
    timezone: '-00:00',
    createdAt: sampleDate.getTime(),
    updatedAt: sampleDate.getTime(),
  } as unknown as NutritionLog,
  food: sampleFood,
  nutrients: { ...nutrientsFor(1.5), alcohol: 0 },
  gramWeight: 150,
  displayName: sampleFood.name,
};

export const sampleMealGroup: MealGroup = {
  groupId: 'preview-meal-group',
  mealName: sampleMeal.name,
  entries: [
    {
      ...sampleDiaryEntry,
      log: { ...sampleDiaryEntry.log, id: 'preview-meal-log' } as NutritionLog,
    },
  ],
  totalNutrients: { calories: 450, protein: 53.4, carbs: 42, fat: 8 },
};

export const ungroupedByType = {
  breakfast: [],
  lunch: [sampleDiaryEntry],
  dinner: [],
  snack: [],
  other: [],
};
export const mealGroupsByType = {
  breakfast: [],
  lunch: [sampleMealGroup],
  dinner: [],
  snack: [],
  other: [],
};
