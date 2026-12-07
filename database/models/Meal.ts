import { Model, Query } from '@nozbe/watermelondb';
import { children, field, writer } from '@nozbe/watermelondb/decorators';

import { resolveMealGraph } from '@/database/services/mealResolution';
import {
  type MealNutrients,
  type MealNutritionBasis,
  ZERO_MEAL_NUTRIENTS,
} from '@/utils/recipeGraph';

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
  @field('nutrition_basis') nutritionBasis?: MealNutritionBasis;
  @field('recipe_servings_count') recipeServingsCount?: number;
  @field('default_portion_name') defaultPortionName?: string;
  @field('serving_grams') servingGrams?: number;

  @field('created_at') declare createdAt: number;
  @field('updated_at') declare updatedAt: number;
  @field('deleted_at') deletedAt?: number;

  @children('meal_foods') declare mealFoods: Query<MealFood>;
  @children('meal_subrecipes') declare subrecipes: Query<MealSubrecipe>;

  get resolvedNutritionBasis(): MealNutritionBasis {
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
    const resolved = await resolveMealGraph(this.id, {
      allowDeletedRoot: true,
      includeNutrients: false,
    });

    return resolved?.rawGrams ?? 0;
  }

  async getReferenceGrams(): Promise<number> {
    const resolved = await resolveMealGraph(this.id, {
      allowDeletedRoot: true,
      includeNutrients: false,
    });

    return resolved?.referenceGrams ?? 0;
  }

  async getTotalNutrients(): Promise<MealNutrients> {
    const resolved = await resolveMealGraph(this.id, {
      allowDeletedRoot: true,
      includeNutrients: true,
    });

    return resolved?.totalNutrients ?? { ...ZERO_MEAL_NUTRIENTS };
  }

  async getNutrientsPerServings(servings: number = 1): Promise<MealNutrients> {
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
