import { addColumns, createTable } from '@nozbe/watermelondb/Schema/migrations';

const migrationV25 = {
  toVersion: 25,
  steps: [
    createTable({
      name: 'workout_plans',
      columns: [
        { name: 'name', type: 'string' },
        { name: 'description', type: 'string', isOptional: true },
        { name: 'cycle_type', type: 'string' },
        { name: 'icon', type: 'string', isOptional: true },
        { name: 'difficulty', type: 'string', isOptional: true },
        { name: 'created_at', type: 'number' },
        { name: 'updated_at', type: 'number' },
        { name: 'deleted_at', type: 'number', isOptional: true },
      ],
    }),
    createTable({
      name: 'workout_plan_templates',
      columns: [
        { name: 'plan_id', type: 'string', isIndexed: true },
        { name: 'template_id', type: 'string', isIndexed: true },
        { name: 'week_days_json', type: 'string', isOptional: true },
        { name: 'position', type: 'number' },
        { name: 'created_at', type: 'number' },
        { name: 'updated_at', type: 'number' },
        { name: 'deleted_at', type: 'number', isOptional: true },
      ],
    }),
    addColumns({
      table: 'workout_logs',
      columns: [{ name: 'plan_id', type: 'string', isOptional: true, isIndexed: true }],
    }),
  ],
};

export default migrationV25;
