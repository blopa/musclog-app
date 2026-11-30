import { addColumns } from '@nozbe/watermelondb/Schema/migrations';

const migrationV20 = {
  toVersion: 20,
  steps: [
    addColumns({
      table: 'nutrition_logs',
      columns: [{ name: 'timezone', type: 'string', isOptional: true }],
    }),
    addColumns({
      table: 'workout_logs',
      columns: [{ name: 'timezone', type: 'string', isOptional: true }],
    }),
  ],
};

export default migrationV20;
