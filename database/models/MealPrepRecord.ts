import { Model } from '@nozbe/watermelondb';
import { field } from '@nozbe/watermelondb/decorators';

import type { MealPrepRecordKind } from '@/services/mealPrepTypes';

/** Local journal of batch snapshots, inventory events, and optional planning data. */
export default class MealPrepRecord extends Model {
  static table = 'meal_prep_records';

  @field('kind') declare kind: MealPrepRecordKind;
  @field('payload') declare payload: string;
  @field('created_at') declare createdAt: number;
  @field('updated_at') declare updatedAt: number;
}
