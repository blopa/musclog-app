import type { SetStateAction } from 'react';

import { createEmptyMicronutrientFormStrings } from '@/components/MicronutrientsExpandableSection';
import type { FoodEditFields } from '@/utils/foodEditForm';

export type FoodFields = FoodEditFields & {
  selectedPortionIds: string[];
  nutritionBasis: 'per_100g' | 'per_serving';
  servingName: string;
};

export const BLANK_FOOD: FoodFields = {
  foodName: '',
  brand: '',
  description: '',
  barcode: '',
  imageUrl: '',
  isFavorite: false,
  calories: '',
  protein: '',
  carbs: '',
  fat: '',
  fiber: '',
  micronutrients: createEmptyMicronutrientFormStrings(),
  selectedPortionIds: [],
  nutritionBasis: 'per_100g',
  servingName: '',
};

export type FoodFormSetter<T extends object = FoodEditFields> = <K extends keyof T>(
  key: K,
  value: SetStateAction<T[K]>
) => void;
