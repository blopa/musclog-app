import { type Model, Q } from '@nozbe/watermelondb';

import { database } from '@/database/database-instance';
import type Food from '@/database/models/Food';
import type FoodFoodPortion from '@/database/models/FoodFoodPortion';
import type FoodPortion from '@/database/models/FoodPortion';
import type Meal from '@/database/models/Meal';
import type MealFood from '@/database/models/MealFood';
import { planFoodDensityUpdate } from '@/database/services/foodDensityUpdate';
import type { ResolvedMealPlan } from '@/services/mealPlanIngredientResolution';
import { prepareMealPrepImport } from '@/services/mealPrep';
import { formatLocalCalendarDayIso, localCalendarDayPlusDays } from '@/utils/calendarDate';
import { sanitizeVolumeEntry } from '@/utils/foodAmountEntry';

type Ingredient = ResolvedMealPlan['recipes'][number]['ingredients'][number];
type Macros = Ingredient['nutritionPer100g'];
type SourceNote = Record<'provided-fallback' | 'ai-estimate', string>;
const NUTRIENTS = ['calories', 'protein', 'carbs', 'fat', 'fiber'] as const;
const microKey = (micros: Food['micros']) =>
  JSON.stringify(
    Object.entries(micros ?? {})
      .filter(([, value]) => value !== undefined)
      .sort(([a], [b]) => a.localeCompare(b))
  );

type SaveMealPlanOptions = {
  requireOpenSlot?: boolean;
  reviewedLocalFoods?: ReadonlyMap<Ingredient, string>;
};

export function externalMealServingNutrition(recipe: ResolvedMealPlan['recipes'][number]): Macros {
  const total: Macros = { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 };
  for (const ingredient of recipe.ingredients) {
    for (const nutrient of NUTRIENTS) {
      total[nutrient] +=
        (ingredient.nutritionPer100g[nutrient] * ingredient.grams) / (100 * recipe.servings);
    }
  }

  return total;
}

function sourceFor(ingredient: Ingredient): string {
  return ingredient.source === 'off' ? 'openfood' : ingredient.source;
}

function foodKey(ingredient: Ingredient): string {
  const nutrients = NUTRIENTS.map((key) => ingredient.nutritionPer100g[key]);
  return JSON.stringify([
    sourceFor(ingredient),
    ingredient.externalId,
    ingredient.nutritionStatus,
    ingredient.name,
    nutrients,
    microKey(ingredient.microsPer100g),
  ]);
}

function matchingFood(ingredient: Ingredient, items: Food[]): Food | undefined {
  return items.find(
    (item) =>
      item.externalId === ingredient.externalId &&
      item.source === sourceFor(ingredient) &&
      item.resolvedNutritionBasis === 'per_100g' &&
      item.isAiGenerated === (ingredient.nutritionStatus !== 'provider') &&
      NUTRIENTS.every((key) => item[key] === ingredient.nutritionPer100g[key]) &&
      (ingredient.microsPer100g === undefined ||
        microKey(item.micros) === microKey(ingredient.microsPer100g))
  );
}

export function externalMealPlanDate(startDate: Date, day: number): Date {
  return localCalendarDayPlusDays(startDate, day - 1);
}

/** Persist reviewed foods, recipes and planned meals atomically. This function never writes intake. */
export async function saveExternalMealPlan(
  plan: ResolvedMealPlan,
  startDate: Date,
  sourceNotes: SourceNote,
  options?: SaveMealPlanOptions
): Promise<void> {
  const planRecipeIds = new Set(plan.recipes.map(({ id }) => id));
  if (
    !Number.isFinite(startDate.getTime()) ||
    planRecipeIds.size !== plan.recipes.length ||
    plan.meals.some(({ recipeId }) => !planRecipeIds.has(recipeId))
  ) {
    throw new Error('Invalid reviewed meal plan');
  }

  return database.write(async () => {
    const now = Date.now();
    const operations: Model[] = [];
    const foods = database.get<Food>('foods');
    const meals = database.get<Meal>('meals');
    const mealFoods = database.get<MealFood>('meal_foods');
    const foodPortions = database.get<FoodPortion>('food_portions');
    const foodPortionLinks = database.get<FoodFoodPortion>('food_food_portions');

    const reviewedLocalFoods = new Map<Ingredient, Food>();
    for (const [ingredient, id] of options?.reviewedLocalFoods ?? []) {
      const current = await foods.find(id).catch(() => null);
      if (
        !current ||
        current.deletedAt ||
        current.name !== ingredient.name ||
        current.resolvedNutritionBasis !== 'per_100g' ||
        NUTRIENTS.some((key) => current[key] !== ingredient.nutritionPer100g[key]) ||
        (ingredient.microsPer100g !== undefined &&
          microKey(current.micros) !== microKey(ingredient.microsPer100g))
      ) {
        throw new Error('A reviewed ingredient has changed');
      }

      reviewedLocalFoods.set(ingredient, current);
    }

    const externalIds = [
      ...new Set(
        plan.recipes
          .flatMap((recipe) => recipe.ingredients.map(({ externalId }) => externalId))
          .filter((id): id is string => id != null)
      ),
    ];
    // Read only relevant external IDs; chunk to remain below SQLite's variable limit.
    const existingFoods: Food[] = [];
    for (let cursor = 0; cursor < externalIds.length; cursor += 400) {
      existingFoods.push(
        ...(await foods
          .query(
            Q.where('external_id', Q.oneOf(externalIds.slice(cursor, cursor + 400))),
            Q.where('deleted_at', Q.eq(null))
          )
          .fetch())
      );
    }

    const [existingPortion] = await foodPortions
      .query(
        Q.where('name', '100g'),
        Q.where('gram_weight', 100),
        Q.where('source', 'basic'),
        Q.where('deleted_at', Q.eq(null)),
        Q.take(1)
      )
      .fetch();

    let defaultPortion = existingPortion;
    const getDefaultPortion = () => {
      if (!defaultPortion) {
        defaultPortion = foodPortions.prepareCreate((row) => {
          row.name = '100g';
          row.gramWeight = 100;
          row.icon = 'scale';
          row.source = 'basic';
          row.scope = 'global';
          row.kind = 'mass';
          row.createdAt = now;
          row.updatedAt = now;
        });
        operations.push(defaultPortion);
      }

      return defaultPortion;
    };

    const plannedDensityByKey = new Map<string, number>();
    for (const recipe of plan.recipes) {
      for (const ingredient of recipe.ingredients) {
        const vol = sanitizeVolumeEntry(ingredient.volume);
        if (vol?.gramsPerMl !== undefined) {
          plannedDensityByKey.set(foodKey(ingredient), vol?.gramsPerMl);
        }
      }
    }

    const seenFoods = new Map<string, Food>();
    const createdFoods = new Set<Food>();
    const existingDensityUpdates = new Map<string, { food: Food; gramsPerMl: number }>();
    const getFood = (ingredient: Ingredient) => {
      const vol = sanitizeVolumeEntry(ingredient.volume);
      const reviewed = reviewedLocalFoods.get(ingredient);
      if (reviewed) {
        if (vol?.gramsPerMl !== undefined) {
          existingDensityUpdates.set(reviewed.id, { food: reviewed, gramsPerMl: vol?.gramsPerMl });
        }

        return reviewed;
      }

      const key = foodKey(ingredient);
      const known =
        seenFoods.get(key) ??
        (ingredient.externalId == null ? undefined : matchingFood(ingredient, existingFoods));
      if (known) {
        if (vol?.gramsPerMl !== undefined && !createdFoods.has(known)) {
          existingDensityUpdates.set(known.id, { food: known, gramsPerMl: vol?.gramsPerMl });
        }

        return known;
      }

      const gramsPerMl = vol?.gramsPerMl ?? plannedDensityByKey.get(key);
      const food = foods.prepareCreate((row) => {
        row.name = ingredient.name;
        row.source = sourceFor(ingredient);
        row.externalId = ingredient.externalId ?? undefined;
        // A preserved provider ID is not a verified match when the numbers came from the import.
        row.isAiGenerated = ingredient.nutritionStatus !== 'provider';
        row.description =
          ingredient.nutritionStatus === 'provider'
            ? undefined
            : sourceNotes[ingredient.nutritionStatus];
        row.calories = ingredient.nutritionPer100g.calories;
        row.protein = ingredient.nutritionPer100g.protein;
        row.carbs = ingredient.nutritionPer100g.carbs;
        row.fat = ingredient.nutritionPer100g.fat;
        row.fiber = ingredient.nutritionPer100g.fiber;
        if (ingredient.microsPer100g !== undefined) {
          row.micros = ingredient.microsPer100g;
        }

        if (gramsPerMl !== undefined) {
          row.gramsPerMl = gramsPerMl;
        }

        row.nutritionBasis = 'per_100g';
        row.isFavorite = false;
        row.createdAt = now;
        row.updatedAt = now;
      });
      const portion = getDefaultPortion();
      operations.push(
        food,
        foodPortionLinks.prepareCreate((row) => {
          row.foodId = food.id;
          row.foodPortionId = portion.id;
          row.isDefault = true;
          row.createdAt = now;
          row.updatedAt = now;
        })
      );
      createdFoods.add(food);
      seenFoods.set(key, food);
      return food;
    };

    const recipes = new Map<string, Meal>();
    for (const recipe of plan.recipes) {
      const meal = meals.prepareCreate((row) => {
        row.name = recipe.name;
        row.description = recipe.instructions ?? undefined;
        row.nutritionBasis = 'per_recipe';
        row.recipeServingsCount = recipe.servings;
        row.isAiGenerated = true;
        row.isFavorite = false;
        row.isArchived = false;
        row.createdAt = now;
        row.updatedAt = now;
      });
      operations.push(meal);
      recipes.set(recipe.id, meal);
      for (const ingredient of recipe.ingredients) {
        const ingredientFood = getFood(ingredient);
        const vol = sanitizeVolumeEntry(ingredient.volume);
        operations.push(
          mealFoods.prepareCreate((row) => {
            row.mealId = meal.id;
            row.foodId = ingredientFood.id;
            row.amount = ingredient.grams;
            if (vol?.enteredUnit && vol?.enteredAmount !== undefined) {
              row.enteredUnit = vol?.enteredUnit;
              row.enteredAmount = vol?.enteredAmount;
            } else {
              row.enteredUnit = 'g';
              row.enteredAmount = ingredient.grams;
            }

            row.createdAt = now;
            row.updatedAt = now;
          })
        );
      }
    }

    for (const { food, gramsPerMl } of existingDensityUpdates.values()) {
      const update = planFoodDensityUpdate(food, gramsPerMl, now);
      if (update) {
        operations.push(update);
      }
    }

    const slots = plan.meals.map(({ recipeId, day, mealType, servings }) => {
      const recipe = recipes.get(recipeId);
      if (!recipe) {
        throw new Error('Missing reviewed meal recipe');
      }

      return {
        recipeId: recipe.id,
        name: recipe.name,
        date: formatLocalCalendarDayIso(externalMealPlanDate(startDate, day)),
        mealType,
        servings,
      };
    });
    const preparedSlots = options?.requireOpenSlot
      ? await prepareMealPrepImport(slots, { requireOpenSlot: true })
      : await prepareMealPrepImport(slots);
    operations.push(...preparedSlots);
    await database.batch(...operations);
  });
}
