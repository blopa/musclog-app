import { addColumns } from '@nozbe/watermelondb/Schema/migrations';

export default {
  toVersion: 48,
  steps: [
    addColumns({
      table: 'workout_logs',
      columns: [{ name: 'session_variant', type: 'string', isOptional: true }],
    }),
  ],
};
