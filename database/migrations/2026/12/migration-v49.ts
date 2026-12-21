import { addColumns } from '@nozbe/watermelondb/Schema/migrations';

export default {
  toVersion: 49,
  steps: [
    addColumns({
      table: 'exercises',
      columns: [{ name: 'catalogue_origin_id', type: 'string', isOptional: true, isIndexed: true }],
    }),
  ],
};
