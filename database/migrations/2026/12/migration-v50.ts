import { createTable } from '@nozbe/watermelondb/Schema/migrations';

import { mealPrepTable } from '@/database/mealPrepSchema';

export default {
  toVersion: 50,
  steps: [createTable(mealPrepTable)],
};
