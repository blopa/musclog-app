import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

import type Meal from '@/database/models/Meal';
import { resolveMeals } from '@/database/services/mealResolution';
import { useKeyedState } from '@/hooks/useKeyedState';
import { handleError } from '@/utils/handleError';
import {
  type Ingredient,
  ingredientFromFoodRow,
  ingredientFromSubrecipeRow,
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

    resolveMeals([meal.id])
      .then((resolved) => {
        const view = resolved.get(meal.id);
        if (cancelled || !view) {
          return;
        }

        setIngredients([
          ...view.foods.map((food) => ingredientFromFoodRow(food, t('food.unknownFood'))),
          ...view.subrecipes.map((recipe) =>
            ingredientFromSubrecipeRow(recipe, t('food.recipe.deletedName'))
          ),
        ]);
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
