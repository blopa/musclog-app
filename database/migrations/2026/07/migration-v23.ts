import { createTable } from '@nozbe/watermelondb/Schema/migrations';

const migrationV23 = {
  toVersion: 23,
  steps: [
    createTable({
      name: 'fasted_days',
      columns: [
        { name: 'date', type: 'number' },
        { name: 'timezone', type: 'string', isOptional: true },
        { name: 'created_at', type: 'number' },
        { name: 'updated_at', type: 'number' },
        { name: 'deleted_at', type: 'number', isOptional: true },
      ],
    }),
  ],
};

export default migrationV23;
