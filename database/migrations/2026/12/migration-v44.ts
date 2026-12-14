import { addColumns } from '@nozbe/watermelondb/Schema/migrations';

const migrationV44 = {
  toVersion: 44,
  steps: [
    addColumns({
      table: 'meals',
      columns: [{ name: 'is_archived', type: 'boolean', isOptional: true }],
    }),
  ],
};

export default migrationV44;
