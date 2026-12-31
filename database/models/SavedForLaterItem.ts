import type { Relation } from '@nozbe/watermelondb';
import { Model } from '@nozbe/watermelondb';
import { field, relation, writer } from '@nozbe/watermelondb/decorators';

import { decryptJson, decryptNumber, decryptOptionalString } from '@/database/encryptionHelpers';
import type { MicrosData } from '@/utils/microsData';

import Food from './Food';
import FoodPortion from './FoodPortion';
import SavedForLaterGroup from './SavedForLaterGroup';

export default class SavedForLaterItem extends Model {
  static table = 'saved_for_later_items';

  static associations = {
    saved_for_later_groups: { type: 'belongs_to' as const, key: 'group_id' },
    foods: { type: 'belongs_to' as const, key: 'food_id' },
    food_portions: { type: 'belongs_to' as const, key: 'portion_id' },
  };

  @field('group_id') declare groupId: string;
  @field('food_id') foodId?: string;
  @field('amount') declare amount: number;
  @field('portion_id') portionId?: string;

  @field('logged_food_name') loggedFoodNameRaw?: string;
  @field('logged_calories') declare loggedCaloriesRaw: string;
  @field('logged_protein') declare loggedProteinRaw: string;
  @field('logged_carbs') declare loggedCarbsRaw: string;
  @field('logged_fat') declare loggedFatRaw: string;
  @field('logged_fiber') declare loggedFiberRaw: string;
  @field('logged_micros_json') loggedMicrosRaw?: string;

  @field('logged_meal_name') loggedMealName?: string;
  @field('original_group_id') originalGroupId?: string;

  @field('created_at') declare createdAt: number;
  @field('updated_at') declare updatedAt: number;
  @field('deleted_at') deletedAt?: number;

  @relation('saved_for_later_groups', 'group_id') declare group: Relation<SavedForLaterGroup>;
  @relation('foods', 'food_id') declare food: Relation<Food>;
  @relation('food_portions', 'portion_id') portion?: Relation<FoodPortion>;

  async getDecryptedSnapshot() {
    const [
      loggedFoodName,
      loggedCalories,
      loggedProtein,
      loggedCarbs,
      loggedFat,
      loggedFiber,
      loggedMicros,
    ] = await Promise.all([
      decryptOptionalString(this.loggedFoodNameRaw),
      decryptNumber(this.loggedCaloriesRaw),
      decryptNumber(this.loggedProteinRaw),
      decryptNumber(this.loggedCarbsRaw),
      decryptNumber(this.loggedFatRaw),
      decryptNumber(this.loggedFiberRaw),
      decryptJson(this.loggedMicrosRaw),
    ]);
    return {
      loggedFoodName: loggedFoodName || undefined,
      loggedCalories,
      loggedProtein,
      loggedCarbs,
      loggedFat,
      loggedFiber,
      loggedMicros: Object.keys(loggedMicros).length > 0 ? (loggedMicros as MicrosData) : undefined,
    };
  }

  async getGramWeight(): Promise<number> {
    if (this.portionId) {
      try {
        const portion = await this.portion;
        if (portion) {
          return this.amount * (portion.gramWeight ?? 0);
        }
      } catch {}
    }

    return this.amount;
  }

  private async isPerServing(): Promise<boolean> {
    if (this.foodId) {
      try {
        const food = await this.food;
        if (food?.nutritionBasis === 'per_serving') {
          return true;
        }
      } catch {}
    }

    if (this.portionId) {
      try {
        const portion = await this.portion;
        if (portion && portion.gramWeight == null) {
          return true;
        }
      } catch {}
    }

    return false;
  }

  async getNutrients() {
    const scale = (await this.isPerServing()) ? this.amount : (await this.getGramWeight()) / 100;
    const s = await this.getDecryptedSnapshot();
    return {
      calories: (s.loggedCalories ?? 0) * scale,
      protein: (s.loggedProtein ?? 0) * scale,
      carbs: (s.loggedCarbs ?? 0) * scale,
      fat: (s.loggedFat ?? 0) * scale,
      fiber: (s.loggedFiber ?? 0) * scale,
      alcohol: (s.loggedMicros?.alcohol ?? 0) * scale,
    };
  }

  @writer
  async markAsDeleted(): Promise<void> {
    const now = Date.now();
    await this.update((record) => {
      record.deletedAt = now;
      record.updatedAt = now;
    });
  }
}
