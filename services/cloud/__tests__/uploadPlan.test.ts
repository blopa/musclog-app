import { SYNCED_TABLES, syncedTable } from '@/utils/cloud/syncedTables';

import { UPLOAD_ORDER } from '../uploadPlan';

describe('the upload order', () => {
  it('sends every synced table once', () => {
    expect(UPLOAD_ORDER.flat().sort()).toEqual([...SYNCED_TABLES.keys()].sort());
  });

  it('sends the rows that hold others first, in the same group', () => {
    for (const group of UPLOAD_ORDER) {
      group.forEach((table, index) => {
        const holder = syncedTable(table)?.heldBy?.table;

        expect(holder ? group.slice(0, index) : [holder]).toContain(holder);
      });
    }
  });
});
