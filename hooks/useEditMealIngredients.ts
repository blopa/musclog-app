import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

import Meal from '@/database/models/Meal';
import { MealService } from '@/database/services/MealService';
import { useKeyedState } from '@/hooks/useKeyedState';
import { parseVolumeUnit, type VolumeUnit } from '@/utils/foodVolume';
import { handleError } from '@/utils/handleError';
import type { SubrecipeBasis } from '@/utils/recipeGraph';

type IngredientBase = {
  localId: string;
  name: string;
  amount: number;
  referenceGrams: number;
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

export type FoodIngredient = IngredientBase & {
  kind: 'food';
  mealFoodId?: string;
  foodId: string;
  isPerServing: boolean;
  portionId?: string;
  enteredUnit?: VolumeUnit;
  enteredAmount?: number;
  foodGramsPerMl?: number | null;
  gramsPerMl?: number;
};

export type SubrecipeIngredient = IngredientBase & {
  kind: 'subrecipe';
  subrecipeRowId?: string;
  subrecipeMealId: string;
  isDeleted: boolean;
  recipeReferenceGrams: number;
  recipeBasis: SubrecipeBasis;
  recipeServingsCount: number;
  servingGrams?: number;
};

export type Ingredient = FoodIngredient | SubrecipeIngredient;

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

  useEffect(() => {
    let cancelled = false;

    if (!meal) {
      return;
    }

    const loadFoods = async (): Promise<Ingredient[]> => {
      const result = await MealService.getMealWithFoods(meal.id);
      if (!result) {
        return [];
      }

      const loaded = await Promise.all(
        result.foods.map(async (mf): Promise<Ingredient | null> => {
          try {
            const food = await mf.food;
            const nutrients = await mf.getNutrients();
            const micros = await mf.getMicros();
            return {
              kind: 'food',
              localId: mf.id,
              mealFoodId: mf.id,
              foodId: mf.foodId,
              name: food?.name ?? t('food.unknownFood'),
              amount: mf.amount,
              referenceGrams: await mf.getReferenceGramWeight(),
              isPerServing: food?.resolvedNutritionBasis === 'per_serving',
              portionId: mf.portionId ?? undefined,
              enteredUnit: parseVolumeUnit(mf.enteredUnit),
              enteredAmount: mf.enteredAmount ?? undefined,
              foodGramsPerMl: food?.gramsPerMl ?? null,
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

      return loaded.filter((ingredient): ingredient is Ingredient => ingredient !== null);
    };

    const loadSubrecipes = async (): Promise<Ingredient[]> => {
      const rows = (await meal.subrecipes.fetch()).filter((row) => !row.deletedAt);
      const loaded = await Promise.all(
        rows.map(async (row): Promise<Ingredient | null> => {
          try {
            const summary = await MealService.getSubrecipeSummary(row);
            return {
              kind: 'subrecipe',
              localId: row.id,
              subrecipeRowId: row.id,
              subrecipeMealId: row.subrecipeMealId,
              name: summary.meal?.name ?? t('food.recipe.deletedName'),
              isDeleted: summary.isDeleted,
              amount: row.amountG,
              referenceGrams: row.amountG,
              recipeReferenceGrams: summary.referenceGrams,
              recipeBasis: summary.meal?.resolvedNutritionBasis ?? 'per_recipe',
              recipeServingsCount: summary.meal?.recipeServingsCount ?? 1,
              servingGrams: summary.meal?.servingGrams ?? undefined,
              ...summary.nutrients,
            };
          } catch (error) {
            await handleError(error, 'useEditMealIngredients.loadSubrecipe', {
              showSnackbar: false,
            });
            return null;
          }
        })
      );

      return loaded.filter((ingredient): ingredient is Ingredient => ingredient !== null);
    };

    Promise.all([loadFoods(), loadSubrecipes()])
      .then(([foods, subrecipes]) => {
        if (!cancelled) {
          setIngredients([...foods, ...subrecipes]);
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

  return { ingredients, setIngredients };
}
