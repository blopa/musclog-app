import { addColumns, createTable } from '@nozbe/watermelondb/Schema/migrations';

const migrationV42 = {
  toVersion: 42,
  steps: [
    addColumns({
      table: 'foods',
      columns: [{ name: 'grams_per_ml', type: 'number', isOptional: true }],
    }),
    addColumns({
      table: 'meal_foods',
      columns: [
        { name: 'entered_unit', type: 'string', isOptional: true },
        { name: 'entered_amount', type: 'number', isOptional: true },
      ],
    }),
    addColumns({
      table: 'nutrition_logs',
      columns: [
        { name: 'entered_unit', type: 'string', isOptional: true },
        { name: 'entered_amount', type: 'number', isOptional: true },
      ],
    }),
    createTable({
      name: 'meal_subrecipes',
      columns: [
        { name: 'meal_id', type: 'string', isIndexed: true },
        { name: 'subrecipe_meal_id', type: 'string', isIndexed: true },
        { name: 'amount_g', type: 'number' },
        { name: 'created_at', type: 'number' },
        { name: 'updated_at', type: 'number' },
        { name: 'deleted_at', type: 'number', isOptional: true },
      ],
    }),
  ],
};

export default migrationV42;
