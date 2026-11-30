import { createTable } from '@nozbe/watermelondb/Schema/migrations';

const migrationV24 = {
  toVersion: 24,
  steps: [
    createTable({
      name: 'notes',
      columns: [
        { name: 'title', type: 'string', isOptional: true },
        { name: 'body', type: 'string' },
        { name: 'created_at', type: 'number', isIndexed: true },
        { name: 'updated_at', type: 'number' },
        { name: 'deleted_at', type: 'number', isOptional: true },
      ],
    }),
  ],
};

export default migrationV24;
