import type { MicrosData } from '@/database/models/Food';
import type { VolumeEntry } from '@/utils/foodVolume';

export type MacroEstimate = {
  name: string;
  kcal: number;
  carbs: number;
  fat: number;
  protein: number;
  fiber: number;
  saturatedFat?: number;
  sugar?: number;
  sodiumMg?: number;
  grams: number;
  barcode?: string;
  foodId?: string;
};

export type TrackMealItem = { index: number; name: string; said: boolean };

export type TrackMealIngredient = {
  volume?: VolumeEntry;
  name: string;
  kcal: number;
  carbs: number;
  fat: number;
  protein: number;
  fiber?: number;
  grams: number;
  microsPer100g?: MicrosData;
  tableFoodCode?: number;
  foodId?: string;
  mealId?: string;
  item?: TrackMealItem;
};

export type TrackedMeal = {
  mealType: 'breakfast' | 'lunch' | 'dinner' | 'snack';
  mealName?: string;
  ingredients: TrackMealIngredient[];
};

export type TrackMealResponse = {
  meals: TrackedMeal[];
};

export type RecipeIngredient = {
  name: string;
  englishName?: string;
  grams: number;
  foodId?: string;
};

export type RecipeTrackedMeal = {
  mealType: 'breakfast' | 'lunch' | 'dinner' | 'snack';
  mealName: string;
  ingredients: RecipeIngredient[];
};

export type RecipeExtractionResponse = {
  meals: RecipeTrackedMeal[];
};

export type MissingIngredientMacrosResponse = {
  ingredients: TrackMealIngredient[];
};

export type GenerateMealPlanResponse = {
  meals: {
    day: number;
    mealType: 'breakfast' | 'lunch' | 'dinner' | 'snack';
    name: string;
    description: string;
    ingredients: TrackMealIngredient[];
  }[];
  description: string;
};

export type NutritionEntry = {
  productTitle: string;
  calories: number;
  carbs: number;
  fat: number;
  protein: number;
  mealType: number;
  fiber?: number;
  sodium?: number;
  sugar?: number;
};
