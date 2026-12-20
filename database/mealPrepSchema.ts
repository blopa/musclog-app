import type { TableSchemaSpec } from '@nozbe/watermelondb/Schema';

export const mealPrepTable: TableSchemaSpec = {
  name: 'meal_prep_records',
  columns: [
    { name: 'kind', type: 'string', isIndexed: true },
    { name: 'payload', type: 'string' },
    { name: 'created_at', type: 'number' },
    { name: 'updated_at', type: 'number' },
  ],
};
