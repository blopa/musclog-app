import LokiJSAdapter from '@nozbe/watermelondb/adapters/lokijs';

import { schema } from '@/database/schema';

// Always supply a memory adapter. The ordinary web adapter can open IndexedDB
// and the native adapter opens musclog.db. Neither is allowed in Storybook.
const Loki = require('lokijs') as { LokiMemoryAdapter: new () => object };
export default new LokiJSAdapter({
  schema,
  dbName: 'musclog-storybook-preview',
  useWebWorker: false,
  useIncrementalIndexedDB: false,
  _testLokiAdapter: new Loki.LokiMemoryAdapter(),
  extraLokiOptions: { autosave: false },
});
