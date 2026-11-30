import { addColumns } from '@nozbe/watermelondb/Schema/migrations';

const migrationV21 = {
  toVersion: 21,
  steps: [
    addColumns({
      table: 'menstrual_cycles',
      columns: [{ name: 'timezone', type: 'string', isOptional: true }],
    }),
    addColumns({
      table: 'nutrition_checkins',
      columns: [{ name: 'timezone', type: 'string', isOptional: true }],
    }),
    addColumns({
      table: 'saved_for_later_groups',
      columns: [{ name: 'timezone', type: 'string', isOptional: true }],
    }),
    addColumns({
      table: 'nutrition_goals',
      columns: [{ name: 'timezone', type: 'string', isOptional: true }],
    }),
    addColumns({
      table: 'exercise_goals',
      columns: [{ name: 'timezone', type: 'string', isOptional: true }],
    }),
  ],
};

export default migrationV21;
