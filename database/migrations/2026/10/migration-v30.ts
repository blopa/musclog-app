import { addColumns, createTable } from '@nozbe/watermelondb/Schema/migrations';

const migrationV30 = {
  toVersion: 30,
  steps: [
    createTable({
      name: 'exercise_user_settings',
      columns: [
        { name: 'exercise_id', type: 'string', isIndexed: true },
        { name: 'weight_unit', type: 'string', isOptional: true },
        { name: 'note', type: 'string', isOptional: true },
        { name: 'created_at', type: 'number' },
        { name: 'updated_at', type: 'number' },
        { name: 'deleted_at', type: 'number', isOptional: true },
      ],
    }),
    addColumns({
      table: 'workout_logs',
      columns: [
        { name: 'notes', type: 'string', isOptional: true },
        { name: 'distance_m', type: 'number', isOptional: true },
        { name: 'activity', type: 'string', isOptional: true },
      ],
    }),
  ],
};

export default migrationV30;
