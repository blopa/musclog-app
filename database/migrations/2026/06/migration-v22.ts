import { addColumns, createTable } from '@nozbe/watermelondb/Schema/migrations';

const migrationV22 = {
  toVersion: 22,
  steps: [
    createTable({
      name: 'period_logs',
      columns: [
        { name: 'menstrual_cycle_id', type: 'string', isIndexed: true },
        { name: 'start_date', type: 'number' },
        { name: 'end_date', type: 'number', isOptional: true },
        { name: 'notes', type: 'string', isOptional: true },
        { name: 'timezone', type: 'string', isOptional: true },
        { name: 'created_at', type: 'number' },
        { name: 'updated_at', type: 'number' },
        { name: 'deleted_at', type: 'number', isOptional: true },
      ],
    }),
    addColumns({
      table: 'menstrual_cycles',
      columns: [{ name: 'life_stage', type: 'string', isOptional: true }],
    }),
  ],
};

export default migrationV22;
