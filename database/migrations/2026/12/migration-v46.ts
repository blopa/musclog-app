import { addColumns } from '@nozbe/watermelondb/Schema/migrations';

const migrationV46 = {
  toVersion: 46,
  steps: [
    addColumns({
      table: 'food_aliases',
      columns: [{ name: 'display_name', type: 'string', isOptional: true }],
    }),
  ],
};

export default migrationV46;
