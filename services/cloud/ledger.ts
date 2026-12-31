import { Q } from '@nozbe/watermelondb';

import type { TableRow } from '@/database/portableRows';
import { fetchRawByIds } from '@/database/queryByIds';
import { putRows, readRows, removeRows } from '@/database/quietWrites';
import type { DocumentPlace } from '@/utils/cloud/documentKeys';

export const LEDGER_TABLE = 'cloud_rows';

export interface LedgerEntry {
  table: string;
  localId: string;
  wireId: string;
  document: string;
}

export const NOWHERE = '';

const entryId = (table: string, localId: string): string => `${table}/${localId}`;

export const documentName = ({ kind, key }: DocumentPlace): string => `${kind}/${key}`;

export function placeNamed(document: string): DocumentPlace {
  const at = document.indexOf('/');
  return { kind: document.slice(0, at), key: document.slice(at + 1) } as DocumentPlace;
}

const entryFrom = (row: TableRow): LedgerEntry => ({
  table: String(row.table_name),
  localId: String(row.row_id),
  wireId: String(row.wire_id),
  document: String(row.document),
});

export class Ledger {
  private readonly entries = new Map<string, LedgerEntry | null>();
  private readonly byWire = new Map<string, LedgerEntry | null>();

  async load(table: string, localIds: Iterable<string>): Promise<void> {
    const missing = [...new Set(localIds)].filter((id) => !this.entries.has(entryId(table, id)));
    const rows = await fetchRawByIds<TableRow>(
      LEDGER_TABLE,
      'id',
      missing.map((id) => entryId(table, id))
    );
    missing.forEach((id) => this.entries.set(entryId(table, id), null));
    rows.forEach((row) => this.remember(entryFrom(row)));
  }

  async loadByWire(table: string, wireIds: Iterable<string>): Promise<void> {
    const missing = [...new Set(wireIds)].filter((id) => !this.byWire.has(entryId(table, id)));
    const rows = await fetchRawByIds<TableRow>(
      LEDGER_TABLE,
      'wire_id',
      missing,
      Q.where('table_name', table)
    );
    missing.forEach((id) => this.byWire.set(entryId(table, id), null));
    rows.forEach((row) => this.remember(entryFrom(row)));
  }

  async all(table: string): Promise<LedgerEntry[]> {
    return (await readRows(LEDGER_TABLE, Q.where('table_name', table))).map(entryFrom);
  }

  get(table: string, localId: string): LedgerEntry | undefined {
    return this.entries.get(entryId(table, localId)) ?? undefined;
  }

  withWireId(table: string, wireId: string): LedgerEntry | undefined {
    return this.byWire.get(entryId(table, wireId)) ?? undefined;
  }

  async put(entries: readonly LedgerEntry[]): Promise<void> {
    const changed = entries.filter((entry) => {
      const current = this.get(entry.table, entry.localId);
      return current?.wireId !== entry.wireId || current.document !== entry.document;
    });
    await putRows(
      LEDGER_TABLE,
      changed.map(({ table, localId, wireId, document }) => ({
        id: entryId(table, localId),
        table_name: table,
        row_id: localId,
        wire_id: wireId,
        document,
        _status: 'synced',
        _changed: '',
      }))
    );
    changed.forEach((entry) => this.remember(entry));
  }

  async forget(entries: readonly LedgerEntry[]): Promise<void> {
    await removeRows(
      LEDGER_TABLE,
      entries.map(({ table, localId }) => entryId(table, localId))
    );

    for (const { table, localId, wireId } of entries) {
      this.entries.set(entryId(table, localId), null);
      this.byWire.set(entryId(table, wireId), null);
    }
  }

  private remember(entry: LedgerEntry): void {
    this.entries.set(entryId(entry.table, entry.localId), entry);
    this.byWire.set(entryId(entry.table, entry.wireId), entry);
  }
}
