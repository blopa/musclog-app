import { Q } from '@nozbe/watermelondb';

import type Food from '@/database/models/Food';
import type FoodFoodPortion from '@/database/models/FoodFoodPortion';
import type FoodPortion from '@/database/models/FoodPortion';
import type Meal from '@/database/models/Meal';
import type MealFood from '@/database/models/MealFood';
import type MealFoodPortion from '@/database/models/MealFoodPortion';
import type MealSubrecipe from '@/database/models/MealSubrecipe';
import { fetchByIds, fetchMapByIds } from '@/database/queryByIds';
import { MealService } from '@/database/services/MealService';
import { MAX_RECIPE_DEPTH } from '@/utils/recipeGraph';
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

import {
  applyCarriedFoodImage,
  applyShareImage,
  defaultPortionLink,
  isActive,
  optionalNumber,
  prepareShareImage,
  type ShareBuild,
  shareRow,
  shareSenderPayload,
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

async function collectNestedRecipes(
  rootId: string
): Promise<{ meals: Meal[]; subrecipeRows: MealSubrecipe[] }> {
  const live = Q.where('deleted_at', Q.eq(null));
  const seen = new Set<string>([rootId]);
  const meals: Meal[] = [];
  const subrecipeRows: MealSubrecipe[] = [];
  let frontier = [rootId];

  for (let level = 0; frontier.length > 0 && level < MAX_RECIPE_DEPTH; level += 1) {
    const levelRows = await fetchByIds<MealSubrecipe>('meal_subrecipes', 'meal_id', frontier, live);
    const nextIds = [...new Set(levelRows.map((row) => row.subrecipeMealId))].filter(
      (id) => !seen.has(id)
    );
    for (const id of nextIds) {
      seen.add(id);
    }

    const found = await fetchMapByIds<Meal>('meals', 'id', nextIds);
    const levelMeals = nextIds.flatMap((id) => {
      const meal = found.get(id);
      return meal ? [meal] : [];
    });
    meals.push(...levelMeals);
    subrecipeRows.push(...levelRows);
    frontier = levelMeals.map((meal) => meal.id);
  }

  const known = new Set(meals.map((meal) => meal.id));

  return { meals, subrecipeRows: subrecipeRows.filter((row) => known.has(row.subrecipeMealId)) };
}

export async function buildMealShareEnvelope(
  mealId: string,
  options: BuildMealShareOptions
): Promise<ShareBuild<MealShareEnvelope>> {
  const mealData = await MealService.getMealWithFoods(mealId);
  if (!mealData) {
    throw new Error('Meal not found');
  }

  const { meal } = mealData;
  const nested = await collectNestedRecipes(meal.id);
  const nestedFoodRows = await Promise.all(
    nested.meals.map(async (nestedMeal) =>
      (await nestedMeal.mealFoods.fetch()).filter((row) => isActive(row))
    )
  );
  const allMealFoodModels = [...mealData.foods, ...nestedFoodRows.flat()];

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

  const rootFoodIds = new Set(mealData.foods.map((row) => row.id));
  const rootMealFoods = mealFoods.filter(({ model }) => rootFoodIds.has(model.id));
  const rootSubrecipeRows = nested.subrecipeRows.filter((row) => row.mealId === meal.id);
  if (rootMealFoods.length === 0 && rootSubrecipeRows.length === 0) {
    throw new MusclogShareError('no-ingredients', 'Cannot share a meal without ingredients');
  }

  const mealPortionLinks = await fetchByIds<MealFoodPortion>(
    'meal_food_portions',
    'meal_id',
    [meal.id, ...nested.meals.map((nestedMeal) => nestedMeal.id)],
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

  const foodIngredients: MealShareIngredient[] = await Promise.all(
    rootMealFoods.map(async ({ food, model, portion }): Promise<MealShareIngredient> => {
      const nutrients = await model.getNutrients();
      const unit =
        food.resolvedNutritionBasis === 'per_serving' ? 'serving' : portion ? 'portion' : 'g';
      return {
        amount: model.amount,
        calories: nutrients.calories,
        name: food.name,
        ...(unit === 'portion' && portion?.name ? { portionName: portion.name } : undefined),
        unit,
      };
    })
  );
  const recipeIngredients: MealShareIngredient[] = await Promise.all(
    rootSubrecipeRows.map(async (row): Promise<MealShareIngredient> => {
      const summary = await MealService.getSubrecipeSummary(row);

      return {
        amount: row.amountG,
        calories: summary.nutrients.calories,
        name: summary.meal?.name ?? '',
        unit: 'g',
      };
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

  const nestedMealRows = nested.meals.map((nestedMeal) => {
    const row = shareRow(nestedMeal);
    delete row.image_url;

    return row;
  });
  const hasNestedRecipes = nested.meals.length > 0;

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
        ...(hasNestedRecipes ? { meal_subrecipes: nested.subrecipeRows.map(shareRow) } : undefined),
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
        totals: await meal.getTotalNutrients(),
      },
    },
    photo: mealImage.outcome,
  };
}

export async function buildMealSharePayload(mealId: string, options: BuildMealShareOptions) {
  return shareSenderPayload(await buildMealShareEnvelope(mealId, options));
}
