import type { TableSchemaSpec } from '@nozbe/watermelondb/Schema';

export const cloudRowsTable: TableSchemaSpec = {
  name: 'cloud_rows',
  columns: [
    { name: 'table_name', type: 'string', isIndexed: true },
    { name: 'row_id', type: 'string' },
    { name: 'wire_id', type: 'string', isIndexed: true },
    { name: 'document', type: 'string' },
  ],
};
