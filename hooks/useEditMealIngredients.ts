import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';

import Meal from '@/database/models/Meal';
import { MealService } from '@/database/services/MealService';
import { useKeyedState } from '@/hooks/useKeyedState';
import { handleError } from '@/utils/handleError';

export type Ingredient = {
  localId: string;
  mealFoodId?: string;
  foodId: string;
  name: string;
  amount: number;
  referenceGrams: number;
  isPerServing: boolean;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  sugar?: number;
  saturatedFat?: number;
  sodium?: number;
  alcohol?: number;
  potassium?: number;
  magnesium?: number;
  zinc?: number;
};

let ingredientLocalIdCounter = 0;

export function createIngredientLocalId(prefix: string): string {
  ingredientLocalIdCounter += 1;
  return `${prefix}-${ingredientLocalIdCounter}`;
}

export function useEditMealIngredients(meal: Meal | undefined) {
  const { t } = useTranslation();
  const [ingredients, setIngredients] = useKeyedState<Ingredient[]>(
    (previous) => (previous === undefined || !meal ? [] : previous.value),
    [meal]
  );
  const removedMealFoodIdsRef = useRef<string[]>([]);

  useEffect(() => {
    let cancelled = false;

    removedMealFoodIdsRef.current = [];

    if (!meal) {
      return;
    }

    MealService.getMealWithFoods(meal.id)
      .then(async (result) => {
        if (!result) {
          return;
        }

        const loaded: (Ingredient | null)[] = await Promise.all(
          result.foods.map(async (mf) => {
            try {
              const food = await mf.food;
              const nutrients = await mf.getNutrients();
              const micros = await mf.getMicros();
              return {
                localId: mf.id,
                mealFoodId: mf.id,
                foodId: mf.foodId,
                name: food?.name ?? t('food.unknownFood'),
                amount: mf.amount,
                referenceGrams: await mf.getReferenceGramWeight(),
                isPerServing: food?.resolvedNutritionBasis === 'per_serving',
                calories: nutrients.calories,
                protein: nutrients.protein,
                carbs: nutrients.carbs,
                fat: nutrients.fat,
                fiber: nutrients.fiber,
                sugar: micros.sugar ?? 0,
                saturatedFat: micros.saturatedFat ?? 0,
                sodium: micros.sodium ?? 0,
                alcohol: micros.alcohol ?? 0,
                potassium: micros.potassium ?? 0,
                magnesium: micros.magnesium ?? 0,
                zinc: micros.zinc ?? 0,
              };
            } catch (error) {
              await handleError(error, 'useEditMealIngredients.loadIngredient', {
                showSnackbar: false,
              });
              return null;
            }
          })
        );

        if (!cancelled) {
          setIngredients(
            loaded.filter((ingredient): ingredient is Ingredient => ingredient !== null)
          );
        }
      })
      .catch((error) => {
        if (!cancelled) {
          // eslint-disable-next-line @typescript-eslint/no-floating-promises
          handleError(error, 'useEditMealIngredients.loadMeal', {
            showSnackbar: false,
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [meal, t, setIngredients]);

  return { ingredients, setIngredients, removedMealFoodIdsRef };
}
