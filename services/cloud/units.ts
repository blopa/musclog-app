import type { TableRow } from '@/database/portableRows';
import { fetchRawByIds } from '@/database/queryByIds';
import { isSetAside, markUnsynced, readRows } from '@/database/quietWrites';
import { SYNCED_TABLES, syncedTable, type SyncedTableName } from '@/utils/cloud/syncedTables';

interface Member {
  table: SyncedTableName;
  row: TableRow;
  root: string;
}

const idOf = (row: TableRow): string => String(row.id);

const holds = (table: SyncedTableName): { part: SyncedTableName; column: string }[] =>
  [...SYNCED_TABLES].flatMap(([part, { heldBy }]) =>
    heldBy?.table === table ? [{ part, column: heldBy.column }] : []
  );

const isInAUnit = (table: SyncedTableName): boolean =>
  syncedTable(table)?.heldBy !== undefined || holds(table).length > 0;

async function rootsOf(
  table: SyncedTableName,
  rows: TableRow[]
): Promise<{ table: SyncedTableName; ids: string[] }> {
  const holder = syncedTable(table)?.heldBy;

  if (!holder || rows.length === 0) {
    return { table, ids: rows.map(idOf) };
  }

  const ids = rows.map((row) => String(row[holder.column]));
  return rootsOf(
    holder.table as SyncedTableName,
    await fetchRawByIds<TableRow>(holder.table, 'id', ids)
  );
}

async function membersUnder(holders: Member[], table: SyncedTableName): Promise<Member[]> {
  const rootOf = new Map(holders.map(({ row, root }) => [idOf(row), root]));
  const members = [...holders];

  for (const { part, column } of holds(table)) {
    const rows = await fetchRawByIds<TableRow>(part, column, [...rootOf.keys()]);
    const parts = rows.map((row) => ({
      table: part,
      row,
      root: rootOf.get(String(row[column])) as string,
    }));
    members.push(...(await membersUnder(parts, part)));
  }

  return members;
}

export async function bringBackChangedUnits(group: readonly SyncedTableName[]): Promise<void> {
  const roots = new Map<SyncedTableName, Set<string>>();
  const waiting = new Set<string>();

  for (const table of group.filter(isInAUnit)) {
    const rows = await readRows(table, isSetAside);
    const { table: rootTable, ids } = await rootsOf(table, rows);
    rows.forEach((row) => waiting.add(`${table}/${idOf(row)}`));
    ids.forEach((id) => roots.set(rootTable, (roots.get(rootTable) ?? new Set()).add(id)));
  }

  for (const [table, ids] of roots) {
    const rows = await fetchRawByIds<TableRow>(table, 'id', [...ids]);
    const members = await membersUnder(
      rows.map((row) => ({ table, row, root: idOf(row) })),
      table
    );
    const changed = new Set(
      members.filter(({ row }) => row._status !== 'synced').map(({ root }) => root)
    );
    const back = members.filter(
      (member) => changed.has(member.root) && waiting.has(`${member.table}/${idOf(member.row)}`)
    );

    for (const part of new Set(back.map((member) => member.table))) {
      await markUnsynced(
        part,
        back.filter((member) => member.table === part).map(({ row }) => idOf(row))
      );
    }
  }
}
