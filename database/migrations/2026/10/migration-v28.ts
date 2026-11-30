import { addColumns, createTable } from '@nozbe/watermelondb/Schema/migrations';

const migrationV28 = {
  toVersion: 28,
  steps: [
    createTable({
      name: 'gyms',
      columns: [
        { name: 'name', type: 'string' },
        { name: 'bar_weight_kg', type: 'number' },
        { name: 'plates_json', type: 'string' },
        { name: 'weight_increment_kg', type: 'number' },
        { name: 'equipment_json', type: 'string' },
        { name: 'weight_unit', type: 'string', isOptional: true },
        { name: 'created_at', type: 'number' },
        { name: 'updated_at', type: 'number' },
        { name: 'deleted_at', type: 'number', isOptional: true },
      ],
    }),
    createTable({
      name: 'exercise_restrictions',
      columns: [
        { name: 'exercise_id', type: 'string', isIndexed: true },
        { name: 'kind', type: 'string' },
        { name: 'note', type: 'string', isOptional: true },
        { name: 'expires_at', type: 'number', isOptional: true },
        { name: 'created_at', type: 'number' },
        { name: 'updated_at', type: 'number' },
        { name: 'deleted_at', type: 'number', isOptional: true },
      ],
    }),
    addColumns({
      table: 'workout_log_exercises',
      columns: [
        { name: 'replaced_exercise_id', type: 'string', isOptional: true },
        { name: 'substitution_reason', type: 'string', isOptional: true },
      ],
    }),
  ],
};

export default migrationV28;
