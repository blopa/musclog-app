import { markUnsynced, removeAllRows } from '@/database/quietWrites';
import { SYNCED_TABLES } from '@/utils/cloud/syncedTables';

import { LEDGER_TABLE } from './ledger';

export async function startOver(): Promise<void> {
  await removeAllRows(LEDGER_TABLE);

  for (const table of SYNCED_TABLES.keys()) {
    await markUnsynced(table);
  }
}
