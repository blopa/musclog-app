import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

import Meal from '@/database/models/Meal';
import { MealService } from '@/database/services/MealService';
import { useKeyedState } from '@/hooks/useKeyedState';
import { parseVolumeUnit } from '@/utils/foodVolume';
import { handleError } from '@/utils/handleError';
import { type Ingredient, microsWithDefaults } from '@/utils/mealIngredients';

export {
  createIngredientLocalId,
  type FoodIngredient,
  type Ingredient,
  type SubrecipeIngredient,
} from '@/utils/mealIngredients';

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
              ...microsWithDefaults(micros),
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
