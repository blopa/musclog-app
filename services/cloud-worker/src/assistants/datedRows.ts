import type { DocumentKind } from '../../../../utils/cloud/documentKeys';
import type { DocumentRows, SyncRow } from '../../../../utils/cloud/documentRows';
import type { DocumentStore } from '../documentStore';
import { changedAt } from '../rows';

export interface DatedTable {
  kind: DocumentKind;
  table: string;
  find: (rows: DocumentRows, id: string) => SyncRow;
}

type Documents = Pick<DocumentStore, 'saveTogether'>;

export const withRow = (rows: DocumentRows, table: string, row: SyncRow): DocumentRows => ({
  ...rows,
  [table]: [...(rows[table] ?? []).filter(({ id }) => id !== row.id), row],
});

export async function changeRow(
  documents: Documents,
  { kind, table, find }: DatedTable,
  { id, from, to }: { id: string; from: string; to: string },
  change: (row: SyncRow) => SyncRow
): Promise<SyncRow> {
  let changed!: SyncRow;
  await documents.saveTogether([
    {
      address: { kind, key: from },
      revise: (current) => {
        changed = change(find(current, id));
        const left: SyncRow =
          from === to ? changed : { id, updated_at: changed.updated_at, gone: 'moved' };

        return withRow(current, table, left);
      },
    },
    ...(from === to
      ? []
      : [
          {
            address: { kind, key: to },
            revise: (current: DocumentRows) => withRow(current, table, changed),
          },
        ]),
  ]);

  return changed;
}

export async function deleteRow(
  documents: Documents,
  { kind, table, find }: DatedTable,
  { id, from }: { id: string; from: string },
  now: number
): Promise<SyncRow> {
  let deleted!: SyncRow;
  await documents.saveTogether([
    {
      address: { kind, key: from },
      revise: (current) => {
        deleted = find(current, id);

        return withRow(current, table, {
          id,
          updated_at: changedAt(deleted, now),
          gone: 'deleted',
        });
      },
    },
  ]);

  return deleted;
}
