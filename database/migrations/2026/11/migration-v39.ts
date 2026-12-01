import { createTable } from '@nozbe/watermelondb/Schema/migrations';

const migrationV39 = {
  toVersion: 39,
  steps: [
    createTable({
      name: 'food_aliases',
      columns: [
        { name: 'alias', type: 'string', isIndexed: true },
        { name: 'food_id', type: 'string', isIndexed: true },
        { name: 'created_at', type: 'number' },
        { name: 'updated_at', type: 'number' },
        { name: 'deleted_at', type: 'number', isOptional: true },
      ],
    }),
  ],
};

export default migrationV39;
