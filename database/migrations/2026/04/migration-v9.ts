import { unsafeExecuteSql } from '@nozbe/watermelondb/Schema/migrations';

const migrationV9 = {
  toVersion: 9,
  steps: [
    unsafeExecuteSql(
      "UPDATE meal_foods SET deleted_at = strftime('%s', 'now') * 1000 WHERE deleted_at IS NULL AND (food_id IS NULL OR food_id = '' OR food_id IN (SELECT id FROM foods WHERE deleted_at IS NOT NULL) OR NOT EXISTS (SELECT 1 FROM foods WHERE foods.id = meal_foods.food_id));"
    ),
    unsafeExecuteSql(
      "UPDATE meal_foods SET deleted_at = strftime('%s', 'now') * 1000 WHERE deleted_at IS NULL AND portion_id IS NOT NULL AND (portion_id = '' OR portion_id IN (SELECT id FROM food_portions WHERE deleted_at IS NOT NULL) OR NOT EXISTS (SELECT 1 FROM food_portions WHERE food_portions.id = meal_foods.portion_id));"
    ),
    unsafeExecuteSql(
      "UPDATE food_food_portions SET deleted_at = strftime('%s', 'now') * 1000 WHERE deleted_at IS NULL AND (food_id IS NULL OR food_id = '' OR food_id IN (SELECT id FROM foods WHERE deleted_at IS NOT NULL) OR NOT EXISTS (SELECT 1 FROM foods WHERE foods.id = food_food_portions.food_id));"
    ),
    unsafeExecuteSql(
      "UPDATE food_food_portions SET deleted_at = strftime('%s', 'now') * 1000 WHERE deleted_at IS NULL AND (food_portion_id IS NULL OR food_portion_id = '' OR food_portion_id IN (SELECT id FROM food_portions WHERE deleted_at IS NOT NULL) OR NOT EXISTS (SELECT 1 FROM food_portions WHERE food_portions.id = food_food_portions.food_portion_id));"
    ),
  ],
};

export default migrationV9;
