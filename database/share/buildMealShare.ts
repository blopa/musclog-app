import { Q } from '@nozbe/watermelondb';

import type Food from '@/database/models/Food';
import type FoodFoodPortion from '@/database/models/FoodFoodPortion';
import type FoodPortion from '@/database/models/FoodPortion';
import type MealFood from '@/database/models/MealFood';
import type MealFoodPortion from '@/database/models/MealFoodPortion';
import { fetchByIds } from '@/database/queryByIds';
import { loadRecipeData, resolveRecipeData } from '@/database/services/mealResolution';
import {
  type MealShareEnvelope,
  type MealShareIngredient,
  MUSCLOG_SHARE_ENVELOPE_VERSION,
  MusclogShareError,
} from '@/utils/share/shareEnvelope';
import {
  MEAL_SHARE_BASE_VERSION,
  MEAL_SHARE_NESTED_VERSION,
  MEAL_SHARE_SPEC,
} from '@/utils/share/shareKinds';
import { type ShareBuild, shareSenderPayload } from '@/utils/share/shareSenderPayload';

import {
  applyCarriedFoodImage,
  applyShareImage,
  defaultPortionLink,
  ingredientUnit,
  isActive,
  optionalNumber,
  prepareShareImage,
  shareRow,
} from './shareRecords';

export interface BuildMealShareOptions {
  includeImage: boolean;
}

async function relatedFood(mealFood: MealFood): Promise<Food | undefined> {
  try {
    const food = await mealFood.food;
    return isActive(food) ? food : undefined;
  } catch {
    return undefined;
  }
}

async function relatedPortion(mealFood: MealFood): Promise<FoodPortion | undefined> {
  if (!mealFood.portionId) {
    return undefined;
  }

  try {
    const portion = await mealFood.portion;
    return isActive(portion) ? portion : undefined;
  } catch {
    return undefined;
  }
}

export async function buildMealShareEnvelope(
  mealId: string,
  options: BuildMealShareOptions
): Promise<ShareBuild<MealShareEnvelope>> {
  const data = await loadRecipeData([mealId]);
  const resolved = (await resolveRecipeData(data, [mealId])).get(mealId);
  if (!resolved || resolved.meal.deletedAt) {
    throw new Error('Meal not found');
  }

  const { meal } = resolved;
  const nestedMeals = [...data.foodRowsByMealId.keys()].flatMap((id) => {
    const nestedMeal = data.mealsById.get(id);
    return id !== meal.id && nestedMeal ? [nestedMeal] : [];
  });
  const nestedIds = new Set(nestedMeals.map((nestedMeal) => nestedMeal.id));
  const subrecipeRows = [...data.subrecipeRowsByMealId.values()]
    .flat()
    .filter((row) => nestedIds.has(row.subrecipeMealId));
  const allMealFoodModels = [...data.foodRowsByMealId.values()].flat();

  const resolvedMealFoods = await Promise.all(
    allMealFoodModels.map(async (model) => ({
      food: await relatedFood(model),
      model,
      portion: await relatedPortion(model),
    }))
  );

  const foods = new Map<string, Food>();
  const portions = new Map<string, FoodPortion>();
  const mealFoods: { model: MealFood; food: Food; portion?: FoodPortion }[] = [];
  for (const { food, model, portion } of resolvedMealFoods) {
    if (!food) {
      continue;
    }

    foods.set(food.id, food);
    if (portion) {
      portions.set(portion.id, portion);
    }

    mealFoods.push({ food, model, portion });
  }

  const rootFoodViews = new Map(resolved.foods.map((view) => [view.row.id, view]));
  const rootMealFoods = mealFoods.filter(({ model }) => rootFoodViews.has(model.id));
  const rootSubrecipes = resolved.subrecipes.filter((view) =>
    nestedIds.has(view.row.subrecipeMealId)
  );
  if (rootMealFoods.length === 0 && rootSubrecipes.length === 0) {
    throw new MusclogShareError('no-ingredients', 'Cannot share a meal without ingredients');
  }

  const mealPortionLinks = await fetchByIds<MealFoodPortion>(
    'meal_food_portions',
    'meal_id',
    [meal.id, ...nestedIds],
    Q.where('deleted_at', Q.eq(null))
  );
  const resolvedMealPortionLinks = await Promise.all(
    mealPortionLinks.map(async (link) => {
      try {
        const portion = await link.foodPortion;
        return isActive(link) && isActive(portion) ? { link, portion } : undefined;
      } catch {
        return undefined;
      }
    })
  );

  const carriedMealPortionLinks: MealFoodPortion[] = [];
  for (const resolved of resolvedMealPortionLinks) {
    if (resolved) {
      portions.set(resolved.portion.id, resolved.portion);
      carriedMealPortionLinks.push(resolved.link);
    }
  }

  const defaultFoodLinks: FoodFoodPortion[] = [];
  for (const linked of await Promise.all([...foods.values()].map(defaultPortionLink))) {
    if (linked) {
      portions.set(linked.portion.id, linked.portion);
      defaultFoodLinks.push(linked.link);
    }
  }

  const foodIngredients = rootMealFoods.map(({ food, model, portion }): MealShareIngredient => {
    const unit = ingredientUnit(food, portion);

    return {
      amount: model.amount,
      calories: rootFoodViews.get(model.id)!.nutrients.calories,
      name: food.name,
      ...(unit === 'portion' && portion?.name ? { portionName: portion.name } : undefined),
      unit,
    };
  });
  const recipeIngredients = rootSubrecipes.map(
    ({ row, meal: recipe, nutrients }): MealShareIngredient => ({
      amount: row.amountG,
      calories: nutrients.calories,
      name: recipe?.name ?? '',
      unit: 'g',
    })
  );
  const ingredients = [...foodIngredients, ...recipeIngredients];

  const mealRow = shareRow(meal);
  const mealImage = await prepareShareImage(meal.imageUrl, 'mealImage', options.includeImage);
  applyShareImage(mealRow, 'image_url', mealImage);
  const assets: MealShareEnvelope['assets'] = mealImage.asset
    ? { mealImage: mealImage.asset }
    : undefined;

  const foodRows = [...foods.values()].map((food) => {
    const row = shareRow(food);
    applyCarriedFoodImage(row, options.includeImage);
    return row;
  });

  const nestedMealRows = nestedMeals.map((nestedMeal) => {
    const row = shareRow(nestedMeal);
    delete row.image_url;

    return row;
  });
  const hasNestedRecipes = nestedMeals.length > 0;

  const mealFoodRows = mealFoods.map(({ model, portion }) => {
    const row = shareRow(model);
    if (model.portionId && !portion) {
      delete row.portion_id;
    }

    return row;
  });

  return {
    envelope: {
      _musclogShare: MUSCLOG_SHARE_ENVELOPE_VERSION,
      ...(assets ? { assets } : undefined),
      createdAtMs: Date.now(),
      kind: 'meal',
      kindVersion: hasNestedRecipes ? MEAL_SHARE_NESTED_VERSION : MEAL_SHARE_BASE_VERSION,
      records: {
        food_food_portions: defaultFoodLinks.map(shareRow),
        food_portions: [...portions.values()].map(shareRow),
        foods: foodRows,
        meal_food_portions: carriedMealPortionLinks.map(shareRow),
        meal_foods: mealFoodRows,
        ...(hasNestedRecipes ? { meal_subrecipes: subrecipeRows.map(shareRow) } : undefined),
        meals: [mealRow, ...nestedMealRows],
      },
      rootId: meal.id,
      rootTable: MEAL_SHARE_SPEC.rootTable,
      summary: {
        description: meal.description || undefined,
        hasImage: Boolean(mealImage.value),
        ingredients,
        name: meal.name,
        nutritionBasis: meal.resolvedNutritionBasis,
        preparedWeightGrams: optionalNumber(meal.preparedWeightGrams),
        recipeServingsCount: optionalNumber(meal.recipeServingsCount),
        servingGrams: optionalNumber(meal.servingGrams),
        totals: resolved.totalNutrients,
      },
    },
    photo: mealImage.outcome,
  };
}

export async function buildMealSharePayload(mealId: string, options: BuildMealShareOptions) {
  return shareSenderPayload(await buildMealShareEnvelope(mealId, options));
}
