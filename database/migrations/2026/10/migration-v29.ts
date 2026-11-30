import { addColumns } from '@nozbe/watermelondb/Schema/migrations';

const migrationV29 = {
  toVersion: 29,
  steps: [
    addColumns({
      table: 'workout_log_sets',
      columns: [{ name: 'adjustment_json', type: 'string', isOptional: true }],
    }),
  ],
};

export default migrationV29;
