import { Q } from '@nozbe/watermelondb';

import { chunked } from '@/database/chunkedQuery';
import { openRow, type TableRow } from '@/database/portableRows';
import { fetchRawByIds } from '@/database/queryByIds';
import { markSynced, readRows, type RowVersion, setAside } from '@/database/quietWrites';
import { UserService } from '@/database/services/UserService';
import { localDayStartMs } from '@/utils/calendarDate';
import {
  MAX_PUSHED_DOCUMENTS,
  MAX_PUSHED_ROWS,
  MAX_SYNC_BODY_BYTES,
  type PushedDocument,
  type SyncRequest,
  type SyncResponse,
} from '@/utils/cloud/apiContract';
import { isDocumentKey } from '@/utils/cloud/documentKeys';
import {
  type DocumentRows,
  EATEN_GRAMS,
  type GoneReason,
  isRowId,
  type SyncRow,
} from '@/utils/cloud/documentRows';
import { collectJsonIds, emptyIdSets, type IdMaps, replaceJsonIds } from '@/utils/cloud/jsonIds';
import {
  REFERENCED_TABLES,
  type SyncedTable,
  syncedTable,
  type SyncedTableName,
} from '@/utils/cloud/syncedTables';
import { referencedIds, sentColumns, toWireRow } from '@/utils/cloud/wireRow';
import { yieldToUi } from '@/utils/flushLoadingPaint';
import { checkRows, type PlacedRow } from '@/utils/rows/checkRows';
import { reportMessage } from '@/utils/sentry';
import { utf8ByteLength } from '@/utils/textBytes';

import { documentName, type Ledger, type LedgerEntry, NOWHERE, placeNamed } from './ledger';
import { newestPerKey, type RuleContext, verdictOn } from './rowRules';
import { columnsOf } from './tableColumns';
import { bringBackChangedUnits } from './units';
import { UPLOAD_ORDER } from './uploadPlan';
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
  ids: TableRow;
  document: string;
  movedFrom: string | null;
  gone: GoneReason | null;
}

interface Judged {
  candidates: Candidate[];
  skipped: number;
}

interface SentRow {
  table: SyncedTableName;
  version: RowVersion;
  entry: LedgerEntry;
  isNew: boolean;
  isDestroyed: boolean;
}

export interface Shipment {
  documents: PushedDocument[];
  knownColumns: SyncRequest['known_columns'];
  sent: SentRow[];
}

const idOf = (row: TableRow): string => String(row.id);
const versionOf = (row: TableRow): RowVersion => ({
  id: idOf(row),
  updated_at: Number(row.updated_at),
});
const isUnsent = Q.where('_status', Q.notEq('synced'));
const isLive = Q.where('deleted_at', Q.eq(null));

const entryOf = ({ table, row, wireId, document }: Candidate): LedgerEntry => ({
  table,
  localId: idOf(row),
  wireId,
  document,
});

const namesSentOf = (table: SyncedTableName): string[] =>
  sentColumns(columnsOf(table), syncedTable(table) as SyncedTable).map(({ name }) => name);

function reportEach(event: string, tables: Iterable<string>): void {
  for (const table of new Set(tables)) {
    reportMessage(`${event}: ${table}`);
  }
}

const documentsOf = ({ document, movedFrom }: Candidate): string[] =>
  movedFrom === null ? [document] : [document, movedFrom];

export class Outbox {
  private readonly lookedAt = new Set<readonly SyncedTableName[]>();

  constructor(
    private readonly ledger: Ledger,
    private readonly wireIds: WireIds
  ) {}

  async next(documentsLeft: number): Promise<Shipment | null> {
    const context = await this.ruleContext();
    const openWorkouts = await this.openWorkouts();

    for (const group of UPLOAD_ORDER) {
      let candidates: Candidate[];

      if (!this.lookedAt.has(group)) {
        this.lookedAt.add(group);
        await bringBackChangedUnits(group);
      }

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

  async settle(
    { sent }: Shipment,
    { too_large: tooLarge, refused }: Pick<SyncResponse, 'too_large' | 'refused'>
  ): Promise<void> {
    const fullDocuments = new Set(tooLarge.map(({ kind, key }) => `${kind}/${key}`));
    const refusedRows = new Set(
      refused.flatMap(({ kind, key, rows }) =>
        Object.entries(rows).flatMap(([table, ids]) =>
          ids.map((id) => `${kind}/${key}/${table}/${id}`)
        )
      )
    );
    const isTurnedAway = ({ entry: { document, table, wireId } }: SentRow): boolean =>
      fullDocuments.has(document) || refusedRows.has(`${document}/${table}/${wireId}`);
    const stored = sent.filter((row) => !isTurnedAway(row));
    const turnedAway = sent.filter(isTurnedAway);

    reportEach(
      'cloud-document-too-large',
      tooLarge.map(({ kind }) => kind)
    );
    reportEach(
      'cloud-row-refused-by-server',
      refused.flatMap(({ rows }) => Object.keys(rows))
    );
    await this.ledger.put([
      ...stored.filter(({ isDestroyed }) => !isDestroyed).map(({ entry }) => entry),
      ...turnedAway
        .filter(({ isNew }) => isNew)
        .map(({ entry }) => ({ ...entry, document: NOWHERE })),
    ]);
    await eachTable(stored, markSynced);
    await eachTable(turnedAway, setAside);
    await this.ledger.forget(
      sent.filter(({ isDestroyed }) => isDestroyed).map(({ entry }) => entry)
    );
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
      const holder = syncedTable(table)?.heldBy;
      const holders = holder ? (found.get(holder.table as SyncedTableName) ?? []) : [];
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
    const window = syncedTable(table)?.oneDocumentPerRow ? MAX_PUSHED_DOCUMENTS : WINDOW;
    const order = syncedTable(table)?.newestBy ?? 'updated_at';
    let judged: Judged;
    let isWindowFull: boolean;

    do {
      const rows = await readRows(table, ...clauses, Q.sortBy(order, Q.desc), Q.take(window));
      const orphans = await this.orphansIn(table, rows);
      isWindowFull = rows.length === window;
      judged = await this.judge(table, rows, context, orphans);
      await yieldToUi();
    } while (isWindowFull && judged.candidates.length === 0 && judged.skipped > 0);

    return judged.candidates;
  }

  private async orphansIn(table: SyncedTableName, rows: TableRow[]): Promise<Set<TableRow>> {
    const holder = syncedTable(table)?.heldBy;

    if (!holder) {
      return new Set();
    }

    const live = rows.filter(({ deleted_at }) => deleted_at == null);
    const holderOf = (row: TableRow) => String(row[holder.column]);
    await this.ledger.load(holder.table, live.map(holderOf));
    return new Set(live.filter((row) => !this.ledger.get(holder.table, holderOf(row))?.document));
  }

  private async judge(
    table: SyncedTableName,
    rows: TableRow[],
    context: RuleContext,
    orphans: ReadonlySet<TableRow> = new Set()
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
    const wanted = verdicts.filter(({ verdict }) => verdict === 'send').map(({ row }) => row);
    const sendable = wanted.filter((row) => !orphans.has(row));
    const placed = await this.placeRows(table, spec, sendable, parentOf);
    const unplaced = placed.filter(({ document }) => document === NOWHERE);

    if (unplaced.length > 0) {
      reportMessage(`cloud-row-without-document: ${table}`);
    }

    const unwanted = verdicts.filter(({ verdict }) => verdict === 'skip').map(({ row }) => row);
    const homeless = [
      ...wanted.filter((row) => orphans.has(row)),
      ...unplaced.map(({ row }) => row),
    ];
    await markSynced(table, unwanted.map(versionOf));
    await setAside(table, homeless.map(versionOf));

    return {
      candidates: placed.filter(({ document }) => document !== NOWHERE),
      skipped: unwanted.length + homeless.length,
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
      const wireId = this.wireIdOf(spec, row, ownIds);
      const ids = { ...referencedIds(spec, row, maps), id: wireId };
      const known = this.ledger.get(table, idOf(row))?.document || null;
      const candidate = { table, row, wireId, ids };

      if (row.deleted_at != null) {
        return { ...candidate, document: known ?? NOWHERE, movedFrom: null, gone: 'deleted' };
      }

      const place = spec.place({ ...row, ...ids } as SyncRow, parentOf(row) as SyncRow | undefined);
      const isValid = place !== undefined && isDocumentKey(place.key) && isRowId(wireId);
      const document = isValid ? documentName(place) : NOWHERE;
      const movedFrom = known !== null && known !== document ? known : null;

      return { ...candidate, document, movedFrom, gone: null };
    });
  }

  private wireIdOf(spec: SyncedTable, row: TableRow, ownIds: ReadonlyMap<string, string>): string {
    switch (spec.wireId) {
      case 'currentUser':
        return CURRENT_USER;
      case 'byType':
        return String(row.type);
      case undefined:
        return ownIds.get(idOf(row)) ?? idOf(row);
    }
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
        ids: { id: wireId },
        document,
        movedFrom: null,
        gone: 'destroyed',
      }));
  }

  private async pack(chosen: Candidate[]): Promise<Shipment | null> {
    const wire: PlacedRow[] = [];

    for (const slice of chunked(chosen, ROWS_PER_SLICE)) {
      wire.push(...(await this.wireRows(slice)));
      await yieldToUi();
    }

    const { rows, tablesAtFault, mended } = checkRows(wire, {
      source: 'sync',
      mends: true,
      expects: (table) => namesSentOf(table as SyncedTableName),
    });
    const leftOut = chosen.filter((_, index) => rows[index] === null);
    reportEach('cloud-row-unsendable', tablesAtFault);
    reportEach(
      'cloud-row-mended',
      mended.filter(({ wasAbsent }) => !wasAbsent).map(({ index }) => wire[index].table)
    );
    await eachTable(
      leftOut.map(({ table, row }) => ({ table, version: versionOf(row) })),
      setAside
    );

    return this.shipment(
      chosen.flatMap((candidate, index) => {
        const row = rows[index] as SyncRow | null;
        return row ? [{ candidate, row }] : [];
      })
    );
  }

  private async shipment(
    sendable: { candidate: Candidate; row: SyncRow }[]
  ): Promise<Shipment | null> {
    const documents = new Map<string, DocumentRows>();
    const packed: Candidate[] = [];
    let bytes = 0;

    const add = (document: string, table: string, row: SyncRow) => {
      const rows = documents.get(document) ?? {};
      (rows[table] ??= []).push(row);
      documents.set(document, rows);
    };

    for (const { candidate, row } of sendable) {
      bytes += utf8ByteLength(JSON.stringify(row));

      if (bytes > MAX_ROWS_BYTES) {
        break;
      }

      packed.push(candidate);
      add(candidate.document, candidate.table, row);

      if (candidate.movedFrom !== null) {
        const { id, updated_at } = row;
        add(candidate.movedFrom, candidate.table, { id, updated_at, gone: 'moved' });
      }
    }

    if (packed.length === 0) {
      return null;
    }

    const sent = packed.map((candidate): SentRow => {
      const entry = entryOf(candidate);
      const isDestroyed = candidate.gone === 'destroyed';
      const { table, row } = candidate;
      const isNew = !isDestroyed && !this.ledger.get(table, entry.localId)?.document;
      return { table, version: versionOf(row), entry, isNew, isDestroyed };
    });
    await this.ledger.put(sent.filter(({ isNew }) => isNew).map(({ entry }) => entry));

    return {
      documents: [...documents].map(([name, rows]) => ({ ...placeNamed(name), rows })),
      knownColumns: Object.fromEntries(
        sent.map(({ table }) => [table, ['id', EATEN_GRAMS, ...namesSentOf(table)]])
      ),
      sent,
    };
  }

  private async wireRows(candidates: Candidate[]): Promise<PlacedRow[]> {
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

    return candidates.map(({ table, row: stored, wireId, ids, gone }, index): PlacedRow => {
      const row = opened[index];

      if (!row) {
        return { table, row: { ...stored, ...ids }, isUnreadable: true };
      }

      if (gone) {
        return {
          table,
          row: { id: wireId, updated_at: Math.round(Number(row.updated_at)), gone },
        };
      }

      const spec = syncedTable(table) as SyncedTable;
      const translated: TableRow = { ...row, ...ids };

      for (const column of spec.jsonColumns ?? []) {
        if (typeof translated[column] === 'string') {
          translated[column] = replaceJsonIds(translated[column], jsonMaps);
        }
      }

      const wire = toWireRow(spec, columnsOf(table), translated);
      const portion =
        row.snapshot_basis === 'per_serving' ? undefined : portions.get(String(row.portion_id));

      if (table === 'nutrition_logs' && portion !== undefined) {
        wire[EATEN_GRAMS] = Number(row.amount) * portion;
      }

      return {
        table,
        row: wire,
        isUnreadable: utf8ByteLength(JSON.stringify(wire)) > MAX_ROW_BYTES,
      };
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
}

async function eachTable(
  rows: readonly { table: SyncedTableName; version: RowVersion }[],
  mark: (table: string, versions: RowVersion[]) => Promise<void>
): Promise<void> {
  for (const table of new Set(rows.map((row) => row.table))) {
    await mark(
      table,
      rows.filter((row) => row.table === table).map(({ version }) => version)
    );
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
