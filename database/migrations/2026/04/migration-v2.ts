import { addColumns, unsafeExecuteSql } from '@nozbe/watermelondb/Schema/migrations';

const migrationV2 = {
  toVersion: 2,
  steps: [
    addColumns({
      table: 'exercises',
      columns: [{ name: 'source', type: 'string', isOptional: true }],
    }),
    unsafeExecuteSql("UPDATE exercises SET source = 'user' WHERE source IS NULL OR source = '';"),
    unsafeExecuteSql(
      "UPDATE exercises SET source = 'app' WHERE rowid IN (SELECT rowid FROM exercises ORDER BY created_at ASC LIMIT 105);"
    ),
  ],
};

export default migrationV2;
