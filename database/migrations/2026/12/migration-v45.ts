import { addColumns } from '@nozbe/watermelondb/Schema/migrations';

const migrationV45 = {
  toVersion: 45,
  steps: [
    addColumns({
      table: 'food_aliases',
      columns: [{ name: 'meal_id', type: 'string', isOptional: true, isIndexed: true }],
    }),
  ],
};

export default migrationV45;
