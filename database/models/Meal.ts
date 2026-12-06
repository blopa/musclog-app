import { Model, Query } from '@nozbe/watermelondb';
import { children, field, writer } from '@nozbe/watermelondb/decorators';

import { MAX_RECIPE_DEPTH } from '@/utils/recipeGraph';

import { MealFood } from './index';
import MealSubrecipe from './MealSubrecipe';

export default class Meal extends Model {
  static table = 'meals';

  static associations = {
    meal_foods: { type: 'has_many' as const, foreignKey: 'meal_id' },
    meal_food_portions: { type: 'has_many' as const, foreignKey: 'meal_id' },
    meal_subrecipes: { type: 'has_many' as const, foreignKey: 'meal_id' },
  };

  @field('is_ai_generated') declare isAiGenerated: boolean;
  @field('name') declare name: string;
  @field('description') description?: string;
  @field('image_url') imageUrl?: string;
  @field('is_favorite') declare isFavorite: boolean;
  @field('prepared_weight_grams') preparedWeightGrams?: number;
  @field('nutrition_basis') nutritionBasis?: 'per_recipe' | 'per_serving' | 'per_gram';
  @field('recipe_servings_count') recipeServingsCount?: number;
  @field('default_portion_name') defaultPortionName?: string;
  @field('serving_grams') servingGrams?: number;

  @field('created_at') declare createdAt: number;
  @field('updated_at') declare updatedAt: number;
  @field('deleted_at') deletedAt?: number;

  @children('meal_foods') declare mealFoods: Query<MealFood>;
  @children('meal_subrecipes') declare subrecipes: Query<MealSubrecipe>;

  get resolvedNutritionBasis(): 'per_recipe' | 'per_serving' | 'per_gram' {
    if (this.nutritionBasis === 'per_serving') {
      return 'per_serving';
    }

    if (this.nutritionBasis === 'per_gram') {
      return 'per_gram';
    }

    return 'per_recipe';
  }

  @writer
  async markAsDeleted(): Promise<void> {
    await this.update((record) => {
      record.deletedAt = Date.now();
      record.updatedAt = Date.now();
    });
  }

  @writer
  async toggleFavorite(): Promise<void> {
    await this.update((record) => {
      record.isFavorite = !record.isFavorite;
      record.updatedAt = Date.now();
    });
  }

  @writer
  async updateName(name: string): Promise<void> {
    await this.update((record) => {
      record.name = name;
      record.updatedAt = Date.now();
    });
  }

  @writer
  async updateDescription(description?: string): Promise<void> {
    await this.update((record) => {
      record.description = description ?? '';
      record.updatedAt = Date.now();
    });
  }

  async getRawGrams(): Promise<number> {
    const [allMealFoods, allSubrecipes] = await Promise.all([
      this.mealFoods.fetch(),
      this.subrecipes.fetch(),
    ]);

    let grams = 0;
    for (const mealFood of allMealFoods.filter((mf) => !mf.deletedAt)) {
      grams += await mealFood.getReferenceGramWeight();
    }

    for (const subrecipe of allSubrecipes.filter((row) => !row.deletedAt)) {
      grams += Number.isFinite(subrecipe.amountG) ? Math.max(0, subrecipe.amountG) : 0;
    }

    return grams;
  }

  async getReferenceGrams(): Promise<number> {
    if (
      this.preparedWeightGrams != null &&
      Number.isFinite(this.preparedWeightGrams) &&
      this.preparedWeightGrams > 0
    ) {
      return this.preparedWeightGrams;
    }

    return this.getRawGrams();
  }

  async getTotalNutrients(): Promise<{
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
    fiber: number;
  }> {
    return this.totalsWithin(new Set([this.id]));
  }

  private async totalsWithin(path: ReadonlySet<string>): Promise<{
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
    fiber: number;
  }> {
    const [allMealFoods, allSubrecipes] = await Promise.all([
      this.mealFoods.fetch(),
      this.subrecipes.fetch(),
    ]);
    const mealFoods = allMealFoods.filter((mf) => !mf.deletedAt);

    let totalCalories = 0;
    let totalProtein = 0;
    let totalCarbs = 0;
    let totalFat = 0;
    let totalFiber = 0;

    for (const mealFood of mealFoods) {
      const nutrients = await mealFood.getNutrients();

      totalCalories += nutrients.calories;
      totalProtein += nutrients.protein;
      totalCarbs += nutrients.carbs;
      totalFat += nutrients.fat;
      totalFiber += nutrients.fiber;
    }

    if (path.size <= MAX_RECIPE_DEPTH) {
      for (const subrecipe of allSubrecipes.filter((row) => !row.deletedAt)) {
        if (path.has(subrecipe.subrecipeMealId)) {
          continue;
        }

        let child: Meal;
        try {
          child = await this.collections.get<Meal>('meals').find(subrecipe.subrecipeMealId);
        } catch {
          continue;
        }

        const reference = await child.getReferenceGrams();
        if (reference <= 0) {
          continue;
        }

        const scale = Math.max(0, subrecipe.amountG) / reference;
        const nested = await child.totalsWithin(new Set([...path, child.id]));

        totalCalories += nested.calories * scale;
        totalProtein += nested.protein * scale;
        totalCarbs += nested.carbs * scale;
        totalFat += nested.fat * scale;
        totalFiber += nested.fiber * scale;
      }
    }

    return {
      calories: totalCalories,
      protein: totalProtein,
      carbs: totalCarbs,
      fat: totalFat,
      fiber: totalFiber,
    };
  }

  async getNutrientsPerServings(servings: number = 1): Promise<{
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
    fiber: number;
  }> {
    const totals = await this.getTotalNutrients();
    const divisor = servings ?? 1;

    return {
      calories: totals.calories / divisor,
      protein: totals.protein / divisor,
      carbs: totals.carbs / divisor,
      fat: totals.fat / divisor,
      fiber: totals.fiber / divisor,
    };
  }
}
