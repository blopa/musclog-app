import { addColumns } from '@nozbe/watermelondb/Schema/migrations';

const migrationV40 = {
  toVersion: 40,
  steps: [
    addColumns({
      table: 'users',
      columns: [{ name: 'handedness', type: 'string', isOptional: true }],
    }),
  ],
};

export default migrationV40;
