import { addColumns } from '@nozbe/watermelondb/Schema/migrations';

const migrationV31 = {
  toVersion: 31,
  steps: [
    addColumns({
      table: 'workout_template_exercises',
      columns: [{ name: 'progression_json', type: 'string', isOptional: true }],
    }),
    addColumns({
      table: 'workout_log_exercises',
      columns: [{ name: 'progression_json', type: 'string', isOptional: true }],
    }),
  ],
};

export default migrationV31;
