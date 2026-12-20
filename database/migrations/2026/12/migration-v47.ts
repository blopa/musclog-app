import { addColumns } from '@nozbe/watermelondb/Schema/migrations';

const migrationV47 = {
  toVersion: 47,
  steps: [
    addColumns({
      table: 'workout_plans',
      columns: [{ name: 'archived_at', type: 'number', isOptional: true, isIndexed: true }],
    }),
  ],
};

export default migrationV47;
