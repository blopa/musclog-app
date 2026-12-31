import { createTable } from '@nozbe/watermelondb/Schema/migrations';

import { cloudRowsTable } from '@/database/cloudRowsSchema';

export default {
  toVersion: 51,
  steps: [createTable(cloudRowsTable)],
};
