import { useKeyedState } from 'platework/src/hooks/useKeyedState';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

import type Meal from '@/database/models/Meal';
import { resolveMeals } from '@/database/services/mealResolution';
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
  const [isLoaded, setIsLoaded] = useKeyedState<boolean>(() => !meal, [meal]);

  useEffect(() => {
    let cancelled = false;

    if (!meal) {
      return;
    }

    resolveMeals([meal.id])
      .then((resolved) => {
        if (cancelled) {
          return;
        }

        const view = resolved.get(meal.id);
        if (view) {
          setIngredients([
            ...view.foods.map((food) => ingredientFromFoodRow(food, t('food.unknownFood'))),
            ...view.subrecipes.map((recipe) =>
              ingredientFromSubrecipeRow(recipe, t('food.recipe.deletedName'))
            ),
          ]);
        }

        setIsLoaded(true);
      })
      .catch((error) => {
        if (cancelled) {
          return;
        }

        handleError(error, 'useEditMealIngredients.loadMeal', {
          showSnackbar: false,
        });
        setIsLoaded(true);
      });

    return () => {
      cancelled = true;
    };
  }, [meal, t, setIngredients, setIsLoaded]);

  return { ingredients, setIngredients, isLoaded };
}
