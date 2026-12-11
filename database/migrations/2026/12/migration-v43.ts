import { addColumns } from '@nozbe/watermelondb/Schema/migrations';

const migrationV43 = {
  toVersion: 43,
  steps: [
    addColumns({
      table: 'workout_log_sets',
      columns: [{ name: 'notes', type: 'string', isOptional: true }],
    }),
  ],
};

export default migrationV43;
