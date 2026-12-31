import { Q } from '@nozbe/watermelondb';

import { openRow, type TableRow } from '@/database/portableRows';
import { chunked, fetchRawByIds } from '@/database/queryByIds';
import { markSynced, readRows, type RowVersion } from '@/database/quietWrites';
import { UserService } from '@/database/services/UserService';
import { localDayStartMs } from '@/utils/calendarDate';
import {
  MAX_PUSHED_DOCUMENTS,
  MAX_PUSHED_ROWS,
  MAX_SYNC_BODY_BYTES,
  type PushedDocument,
} from '@/utils/cloud/apiContract';
import { isDocumentKey } from '@/utils/cloud/documentKeys';
import {
  type DocumentRows,
  EATEN_GRAMS,
  type GoneReason,
  isRowId,
  type KnownColumns,
  type SyncRow,
} from '@/utils/cloud/documentRows';
import { collectJsonIds, emptyIdSets, type IdMaps, replaceJsonIds } from '@/utils/cloud/jsonIds';
import {
  REFERENCED_TABLES,
  type SyncedTable,
  syncedTable,
  type SyncedTableName,
} from '@/utils/cloud/syncedTables';
import { sentColumns, toWireRow } from '@/utils/cloud/wireRow';
import { yieldToUi } from '@/utils/flushLoadingPaint';
import { reportMessage } from '@/utils/sentry';
import { utf8ByteLength } from '@/utils/textBytes';

import { documentName, type Ledger, type LedgerEntry, NOWHERE, placeNamed } from './ledger';
import { newestPerKey, type RuleContext, verdictOn } from './rowRules';
import { columnsOf } from './tableColumns';
import { HELD_BY, ONE_DOCUMENT_PER_ROW, UPLOAD_ORDER } from './uploadPlan';
import type { WireIds } from './wireIds';

const WINDOW = MAX_PUSHED_ROWS;
const ROWS_PER_SLICE = 50;
const MAX_ROW_BYTES = MAX_SYNC_BODY_BYTES / 2;
const MAX_ROWS_BYTES = MAX_SYNC_BODY_BYTES - 32 * 1024;

export const CURRENT_USER = 'me';

interface Candidate {
  table: SyncedTableName;
  row: TableRow;
  wireId: string;
  document: string;
  movedFrom: string | null;
  gone: GoneReason | null;
}

interface Judged {
  candidates: Candidate[];
  skipped: number;
}

export interface Shipment {
  documents: PushedDocument[];
  knownColumns: KnownColumns;
  sent: { table: SyncedTableName; version: RowVersion }[];
  settled: LedgerEntry[];
  destroyed: LedgerEntry[];
}

const idOf = (row: TableRow): string => String(row.id);
const versionOf = (row: TableRow): RowVersion => ({
  id: idOf(row),
  updated_at: Number(row.updated_at),
});
const isUnsent = Q.where('_status', Q.notEq('synced'));
const isLive = Q.where('deleted_at', Q.eq(null));

function translate(spec: SyncedTable, row: TableRow, wireId: string, maps: IdMaps): TableRow {
  const references = Object.entries(spec.references ?? {}).map(([column, table]) => {
    const id = row[column];
    return [column, id == null ? id : (maps[table]?.get(String(id)) ?? id)] as const;
  });

  return { ...row, ...Object.fromEntries(references), id: wireId };
}

const entryOf = ({ table, row, wireId, document }: Candidate): LedgerEntry => ({
  table,
  localId: idOf(row),
  wireId,
  document,
});

const documentsOf = ({ document, movedFrom }: Candidate): string[] =>
  movedFrom === null ? [document] : [document, movedFrom];

export class Outbox {
  constructor(
    private readonly ledger: Ledger,
    private readonly wireIds: WireIds
  ) {}

  async next(documentsLeft: number): Promise<Shipment | null> {
    const context = await this.ruleContext();
    const openWorkouts = await this.openWorkouts();

    for (const group of UPLOAD_ORDER) {
      let candidates: Candidate[];

      do {
        candidates = await this.candidates(group, context, openWorkouts);
        const chosen = chooseDocuments(candidates, Math.min(documentsLeft, MAX_PUSHED_DOCUMENTS));

        if (candidates.length > 0 && chosen.length === 0) {
          return null;
        }

        const shipment = await this.pack(chosen);

        if (shipment) {
          return shipment;
        }
      } while (candidates.length > 0);
    }

    return null;
  }

  async settle({ sent, settled, destroyed }: Shipment): Promise<void> {
    await this.ledger.put(settled);
    await this.markHandled(sent);
    await this.ledger.forget(destroyed);
  }

  private async ruleContext(): Promise<RuleContext> {
    const [user, settings] = await Promise.all([
      UserService.getCurrentUser(),
      readRows('settings'),
    ]);

    return {
      ledger: this.ledger,
      currentUserId: user?.id ?? null,
      settingsInUse: new Set(newestPerKey(settings, ({ type }) => String(type)).map(idOf)),
      startOfToday: localDayStartMs(new Date()),
    };
  }

  private async openWorkouts(): Promise<Partial<Record<SyncedTableName, Q.Clause>>> {
    const logs = await readRows('workout_logs', Q.where('completed_at', Q.eq(null)), isLive);

    if (logs.length === 0) {
      return {};
    }

    const logIds = logs.map(idOf);
    const exercises = await fetchRawByIds<TableRow>(
      'workout_log_exercises',
      'workout_log_id',
      logIds
    );

    return {
      workout_logs: Q.where('id', Q.notIn(logIds)),
      workout_log_exercises: Q.where('workout_log_id', Q.notIn(logIds)),
      workout_log_sets: Q.where('log_exercise_id', Q.notIn(exercises.map(idOf))),
    };
  }

  private async candidates(
    group: readonly SyncedTableName[],
    context: RuleContext,
    openWorkouts: Partial<Record<SyncedTableName, Q.Clause>>
  ): Promise<Candidate[]> {
    const found = new Map<SyncedTableName, TableRow[]>();
    const candidates: Candidate[] = [];

    for (const table of group) {
      const clauses = openWorkouts[table] ? [isUnsent, openWorkouts[table]] : [isUnsent];
      const holder = HELD_BY[table];
      const holders = holder ? (found.get(holder.table) ?? []) : [];
      const inTable =
        holder && holders.length > 0
          ? await this.heldBy(holder.column, holders, table, clauses, context)
          : await this.newest(table, clauses, context);

      found.set(
        table,
        inTable.map(({ row }) => row)
      );
      candidates.push(...inTable);
    }

    return candidates.concat(
      group.includes('meal_prep_records') ? await this.destroyed('meal_prep_records') : []
    );
  }

  private async heldBy(
    column: string,
    holders: TableRow[],
    table: SyncedTableName,
    clauses: Q.Clause[],
    context: RuleContext
  ): Promise<Candidate[]> {
    const rows = await fetchRawByIds<TableRow>(table, column, holders.map(idOf), ...clauses);
    return (await this.judge(table, rows, context)).candidates;
  }

  private async newest(
    table: SyncedTableName,
    clauses: Q.Clause[],
    context: RuleContext
  ): Promise<Candidate[]> {
    const window = ONE_DOCUMENT_PER_ROW.has(table) ? MAX_PUSHED_DOCUMENTS : WINDOW;
    const order = syncedTable(table)?.newestBy ?? 'updated_at';
    let judged: Judged;
    let isWindowFull: boolean;

    do {
      const rows = await readRows(table, ...clauses, Q.sortBy(order, Q.desc), Q.take(window));
      isWindowFull = rows.length === window;
      judged = await this.judge(table, rows, context);
      await yieldToUi();
    } while (isWindowFull && judged.candidates.length === 0 && judged.skipped > 0);

    return judged.candidates;
  }

  private async judge(
    table: SyncedTableName,
    rows: TableRow[],
    context: RuleContext
  ): Promise<Judged> {
    const spec = syncedTable(table) as SyncedTable;
    await this.ledger.load(table, rows.map(idOf));
    const parents = await this.parentsOf(spec, rows);
    const parentOf = (row: TableRow) =>
      spec.parent && parents.get(String(row[spec.parent.column] ?? ''));

    if (table === 'food_food_portions') {
      await this.ledger.load('foods', parents.keys());
    }

    const verdicts = rows.map((row) => ({
      row,
      verdict: verdictOn(table, row, context, parentOf(row)),
    }));
    const sendable = verdicts.filter(({ verdict }) => verdict === 'send').map(({ row }) => row);
    const placed = await this.placeRows(table, spec, sendable, parentOf);
    const unplaced = placed.filter(({ document }) => document === NOWHERE);

    if (unplaced.length > 0) {
      reportMessage(`cloud-row-without-document: ${table}`);
    }

    const skipped = [
      ...verdicts.filter(({ verdict }) => verdict === 'skip').map(({ row }) => row),
      ...unplaced.map(({ row }) => row),
    ];
    await markSynced(table, skipped.map(versionOf));

    return {
      candidates: placed.filter(({ document }) => document !== NOWHERE),
      skipped: skipped.length,
    };
  }

  private async parentsOf(
    { parent }: SyncedTable,
    rows: TableRow[]
  ): Promise<Map<string, TableRow>> {
    if (!parent) {
      return new Map();
    }

    const ids = rows.map((row) => row[parent.column]).filter((id) => id != null);
    const parents = await fetchRawByIds<TableRow>(parent.table, 'id', ids.map(String));
    return new Map(parents.map((row) => [idOf(row), row]));
  }

  private async placeRows(
    table: SyncedTableName,
    spec: SyncedTable,
    rows: TableRow[],
    parentOf: (row: TableRow) => TableRow | undefined
  ): Promise<Candidate[]> {
    const ownIds = await this.wireIds.toWire(table, rows.map(idOf));
    const maps = await this.referencesOf(spec, rows);

    return rows.map((row) => {
      const wireId = this.wireIdOf(table, row, ownIds);
      const known = this.ledger.get(table, idOf(row))?.document || null;

      if (row.deleted_at != null) {
        return { table, row, wireId, document: known ?? NOWHERE, movedFrom: null, gone: 'deleted' };
      }

      const place = spec.place(
        translate(spec, row, wireId, maps) as SyncRow,
        parentOf(row) as SyncRow | undefined
      );
      const isValid =
        place !== undefined &&
        isDocumentKey(place.key) &&
        isRowId(wireId) &&
        Number.isFinite(row.updated_at);
      const document = isValid ? documentName(place) : NOWHERE;
      const movedFrom = known !== null && known !== document ? known : null;

      return { table, row, wireId, document, movedFrom, gone: null };
    });
  }

  private wireIdOf(
    table: SyncedTableName,
    row: TableRow,
    ownIds: ReadonlyMap<string, string>
  ): string {
    if (table === 'users') {
      return CURRENT_USER;
    }

    return table === 'settings' ? String(row.type) : (ownIds.get(idOf(row)) ?? idOf(row));
  }

  private async referencesOf(spec: SyncedTable, rows: TableRow[]): Promise<IdMaps> {
    const ids = emptyIdSets();

    for (const [column, table] of Object.entries(spec.references ?? {})) {
      rows.forEach((row) => row[column] != null && ids[table].add(String(row[column])));
    }

    return this.wireMaps(ids);
  }

  private async wireMaps(ids: ReturnType<typeof emptyIdSets>): Promise<IdMaps> {
    const maps: IdMaps = {};

    for (const table of REFERENCED_TABLES) {
      maps[table] = await this.wireIds.toWire(table, ids[table]);
    }

    return maps;
  }

  private async destroyed(table: SyncedTableName): Promise<Candidate[]> {
    const known = (await this.ledger.all(table)).filter(({ document }) => document !== NOWHERE);
    const rows = await fetchRawByIds<TableRow>(
      table,
      'id',
      known.map(({ localId }) => localId)
    );
    const present = new Set(rows.map(idOf));

    return known
      .filter(({ localId }) => !present.has(localId))
      .map(({ localId, wireId, document }) => ({
        table,
        row: { id: localId, updated_at: Date.now() },
        wireId,
        document,
        movedFrom: null,
        gone: 'destroyed',
      }));
  }

  private async pack(chosen: Candidate[]): Promise<Shipment | null> {
    const documents = new Map<string, DocumentRows>();
    const packed: Candidate[] = [];
    const unsendable: Candidate[] = [];
    let bytes = 0;

    const add = (document: string, table: string, row: SyncRow) => {
      const rows = documents.get(document) ?? {};
      (rows[table] ??= []).push(row);
      documents.set(document, rows);
    };

    slices: for (const slice of chunked(chosen, ROWS_PER_SLICE)) {
      const rows = await this.wireRows(slice);

      for (const [index, candidate] of slice.entries()) {
        const row = rows[index];
        const size = row ? utf8ByteLength(JSON.stringify(row)) : 0;

        if (!row || size > MAX_ROW_BYTES) {
          unsendable.push(candidate);
          continue;
        }

        if (bytes + size > MAX_ROWS_BYTES) {
          break slices;
        }

        bytes += size;
        packed.push(candidate);
        add(candidate.document, candidate.table, row);

        if (candidate.movedFrom !== null) {
          const { id, updated_at } = row;
          add(candidate.movedFrom, candidate.table, { id, updated_at, gone: 'moved' });
        }
      }

      await yieldToUi();
    }

    await this.giveUpOn(unsendable);

    return packed.length > 0 ? this.shipment(packed, documents) : null;
  }

  private async shipment(
    packed: Candidate[],
    documents: Map<string, DocumentRows>
  ): Promise<Shipment> {
    const entries = packed.filter(({ gone }) => gone !== 'destroyed').map(entryOf);
    await this.ledger.put(
      entries.filter(({ table, localId }) => !this.ledger.get(table, localId)?.document)
    );
    const tables = [...new Set(packed.map(({ table }) => table))];

    return {
      documents: [...documents].map(([name, rows]) => ({ ...placeNamed(name), rows })),
      knownColumns: Object.fromEntries(
        tables.map((table) => [
          table,
          [
            'id',
            EATEN_GRAMS,
            ...sentColumns(columnsOf(table), syncedTable(table) as SyncedTable).map(
              ({ name }) => name
            ),
          ],
        ])
      ),
      sent: packed.map(({ table, row }) => ({ table, version: versionOf(row) })),
      settled: entries,
      destroyed: packed.filter(({ gone }) => gone === 'destroyed').map(entryOf),
    };
  }

  private async wireRows(candidates: Candidate[]): Promise<(SyncRow | null)[]> {
    const opened = await Promise.all(
      candidates.map(async ({ table, row, gone }) =>
        gone ? row : openRow(table, row).catch(() => null)
      )
    );
    const jsonIds = emptyIdSets();
    candidates.forEach(({ table }, index) => {
      for (const column of syncedTable(table)?.jsonColumns ?? []) {
        collectJsonIds(String(opened[index]?.[column] ?? ''), jsonIds);
      }
    });
    const jsonMaps = await this.wireMaps(jsonIds);
    const portions = await this.portionsIn(candidates);
    const maps = new Map<string, IdMaps>();

    for (const table of new Set(candidates.map((candidate) => candidate.table))) {
      const rows = candidates.filter((candidate) => candidate.table === table);
      maps.set(
        table,
        await this.referencesOf(
          syncedTable(table) as SyncedTable,
          rows.map(({ row }) => row)
        )
      );
    }

    return candidates.map(({ table, wireId, gone }, index) => {
      const row = opened[index];

      if (!row) {
        return null;
      }

      if (gone) {
        return { id: wireId, updated_at: Math.round(Number(row.updated_at)), gone };
      }

      const spec = syncedTable(table) as SyncedTable;
      const translated = translate(spec, row, wireId, maps.get(table) ?? {});

      for (const column of spec.jsonColumns ?? []) {
        if (typeof translated[column] === 'string') {
          translated[column] = replaceJsonIds(translated[column], jsonMaps);
        }
      }

      const wire = toWireRow(spec, columnsOf(table), translated);
      const portion =
        row.snapshot_basis === 'per_serving' ? undefined : portions.get(String(row.portion_id));

      return table === 'nutrition_logs' && portion !== undefined
        ? { ...wire, [EATEN_GRAMS]: Number(row.amount) * portion }
        : wire;
    });
  }

  private async portionsIn(candidates: Candidate[]): Promise<Map<string, number>> {
    const ids = candidates
      .filter(({ table, row }) => table === 'nutrition_logs' && row.portion_id != null)
      .map(({ row }) => String(row.portion_id));
    const portions = await fetchRawByIds<TableRow>('food_portions', 'id', ids);

    return new Map(
      portions
        .filter(({ gram_weight }) => gram_weight != null)
        .map((row) => [idOf(row), Number(row.gram_weight)])
    );
  }

  private async giveUpOn(candidates: Candidate[]): Promise<void> {
    for (const table of new Set(candidates.map((candidate) => candidate.table))) {
      reportMessage(`cloud-row-unsendable: ${table}`);
    }

    await this.markHandled(
      candidates.map(({ table, row }) => ({ table, version: versionOf(row) }))
    );
  }

  private async markHandled(rows: Shipment['sent']): Promise<void> {
    const byTable = new Map<SyncedTableName, RowVersion[]>();

    for (const { table, version } of rows) {
      byTable.set(table, [...(byTable.get(table) ?? []), version]);
    }

    for (const [table, versions] of byTable) {
      await markSynced(table, versions);
    }
  }
}

function chooseDocuments(candidates: Candidate[], maxDocuments: number): Candidate[] {
  const documents = new Set<string>();
  const chosen: Candidate[] = [];
  let rows = 0;

  for (const candidate of candidates) {
    const touched = documentsOf(candidate);
    const added = touched.filter((document) => !documents.has(document));

    if (documents.size + added.length <= maxDocuments && rows + touched.length <= MAX_PUSHED_ROWS) {
      added.forEach((document) => documents.add(document));
      rows += touched.length;
      chosen.push(candidate);
    }
  }

  return chosen;
}
