import { addColumns } from '@nozbe/watermelondb/Schema/migrations';

const migrationV35 = {
  toVersion: 35,
  steps: [
    addColumns({
      table: 'exercise_user_settings',
      columns: [{ name: 'rep_ceiling', type: 'number', isOptional: true }],
    }),
  ],
};

export default migrationV35;
