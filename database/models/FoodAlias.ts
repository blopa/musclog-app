import { Model } from '@nozbe/watermelondb';
import { field, writer } from '@nozbe/watermelondb/decorators';

export default class FoodAlias extends Model {
  static table = 'food_aliases';

  static associations = {
    foods: { type: 'belongs_to' as const, key: 'food_id' },
  };

  @field('alias') declare alias: string;
  @field('food_id') declare foodId: string;
  @field('meal_id') mealId?: string;
  @field('display_name') displayName?: string;
  @field('created_at') declare createdAt: number;
  @field('updated_at') declare updatedAt: number;
  @field('deleted_at') deletedAt?: number;

  @writer
  async markAsDeleted(): Promise<void> {
    const now = Date.now();
    await this.update((record) => {
      record.deletedAt = now;
      record.updatedAt = now;
    });
  }
}
