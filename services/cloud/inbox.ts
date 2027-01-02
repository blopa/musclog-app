import type { Model } from '@nozbe/watermelondb';
import { Q } from '@nozbe/watermelondb';
import { randomUUID } from 'expo-crypto';

import { chunked, MAX_BATCH_OPERATIONS } from '@/database/chunkedQuery';
import { commitPrepared } from '@/database/commitPrepared';
import { database } from '@/database/database-instance';
import { sealRow, type TableRow } from '@/database/portableRows';
import { fetchMapByIds, fetchRawByIds } from '@/database/queryByIds';
import { markSynced, markUnsynced, prepareQuietWrite, readRows } from '@/database/quietWrites';
import { UserService } from '@/database/services/UserService';
import type { PushedDocument, ReceivedDocument } from '@/utils/cloud/apiContract';
import { FOODS } from '@/utils/cloud/documentKeys';
import type { DocumentRows, SyncRow } from '@/utils/cloud/documentRows';
import { collectJsonIds, emptyIdSets, type IdMaps, replaceJsonIds } from '@/utils/cloud/jsonIds';
import { decidePull, type Preference, type PullDecision } from '@/utils/cloud/pullDecision';
import { isSharedFoodId } from '@/utils/cloud/sharedFoods';
import { isSyncedSetting } from '@/utils/cloud/syncedSettings';
import {
  CYCLE_METRIC_TYPES,
  REFERENCED_TABLES,
  type SyncedTable,
  syncedTable,
  type SyncedTableName,
} from '@/utils/cloud/syncedTables';
import { keepOnThisPhone, referencedIds, sentColumns } from '@/utils/cloud/wireRow';
import { yieldToUi } from '@/utils/flushLoadingPaint';
import { checkRows } from '@/utils/rows/checkRows';
import { reportMessage } from '@/utils/sentry';

import { documentName, type Ledger, type LedgerEntry, NOWHERE } from './ledger';
import { newestPerKey } from './rowRules';
import { columnsOf } from './tableColumns';
import { isBasicPortionId, isUntouched, type WireIds } from './wireIds';

const ROWS_PER_SLICE = 20;

export interface AppliedRow {
  table: SyncedTableName;
  id: string;
  change: 'created' | 'updated' | 'deleted';
  isFromAssistant: boolean;
}

interface Arrival {
  row: SyncRow;
  localId: string;
  local: TableRow | undefined;
  decision: PullDecision;
}

type Write = { id: string; raw: TableRow; readAt: number | null } & (
  { change: AppliedRow['change'] } | { change: 'outbid' }
);

const idOf = (row: TableRow): string => String(row.id);
const isLive = Q.where('deleted_at', Q.eq(null));
const isGone = (row: TableRow): boolean => row.deleted_at != null;
const departure = (table: string, wireId: string, document: string): string =>
  `${table}/${wireId}@${document}`;

const ACCOUNT_TABLES: readonly SyncedTableName[] = ['users', 'settings'];

const isWelcome = (table: SyncedTableName, row: SyncRow): boolean => {
  if (table === 'settings') {
    return isSyncedSetting(row.id);
  }

  return table !== 'user_metrics' || !CYCLE_METRIC_TYPES.includes(String(row.type));
};

const isTouched = (row: TableRow): boolean => !isUntouched(row);

type PulledDocument = PushedDocument & { seq: number };

function checked(documents: readonly ReceivedDocument[]): PulledDocument[] {
  const placed = documents.flatMap(({ rows }, document) =>
    Object.entries(rows)
      .filter(([table]) => syncedTable(table))
      .flatMap(([table, tableRows]) => tableRows.map((row) => ({ document, table, row })))
  );
  const { rows, tablesAtFault, mended } = checkRows(placed, { source: 'sync', mends: true });
  const sound = documents.map((): DocumentRows => ({}));

  placed.forEach(({ document, table }, index) => {
    const row = rows[index];

    if (row) {
      (sound[document][table] ??= []).push(row as SyncRow);
    }
  });
  tablesAtFault.forEach((table) => reportMessage(`cloud-row-refused: ${table}`));
  new Set(mended.map(({ index }) => placed[index].table)).forEach((table) =>
    reportMessage(`cloud-pulled-row-mended: ${table}`)
  );

  return documents.map((document, index) => ({ ...document, rows: sound[index] }));
}

export class Inbox {
  constructor(
    private readonly ledger: Ledger,
    private readonly wireIds: WireIds,
    private readonly isJoining: boolean
  ) {}

  async apply(received: readonly ReceivedDocument[]): Promise<AppliedRow[]> {
    const documents = checked(received);
    const departures = new Set(
      documents.flatMap(({ kind, key, rows }) =>
        Object.entries(rows).flatMap(([table, tableRows]) =>
          tableRows
            .filter(({ gone }) => gone === 'moved')
            .map(({ id }) => departure(table, id, `${kind}/${key}`))
        )
      )
    );
    const foodsFirst = [...documents].sort(
      (a, b) => Number(b.kind === FOODS) - Number(a.kind === FOODS) || a.seq - b.seq
    );
    const applied: AppliedRow[] = [];

    for (const { kind, key, rows } of foodsFirst) {
      const document = documentName({ kind, key } as Parameters<typeof documentName>[0]);

      for (const [table, tableRows] of Object.entries(rows)) {
        applied.push(
          ...(await this.applyRows(table as SyncedTableName, tableRows, document, departures))
        );
      }
    }

    return applied;
  }

  private async applyRows(
    table: SyncedTableName,
    rows: SyncRow[],
    document: string,
    departures: ReadonlySet<string>
  ): Promise<AppliedRow[]> {
    const spec = syncedTable(table) as SyncedTable;
    const present = rows.filter((row) => row.gone !== 'moved' && isWelcome(table, row));
    await this.noteDepartures(
      table,
      rows.filter(({ gone }) => gone === 'moved'),
      document
    );
    const localIds = await this.localIds(table, present);
    const localRows = new Map(
      (await fetchRawByIds<TableRow>(table, 'id', [...localIds.values()])).map((row) => [
        idOf(row),
        { ...row },
      ])
    );
    await this.ledger.load(table, localIds.values());

    const arrivals = present.flatMap((row): Arrival[] => {
      const localId = localIds.get(row.id);

      if (localId === undefined) {
        return [];
      }

      const local = localRows.get(localId);
      const decision = this.decide(table, spec, row, localId, local, document, departures);
      return decision ? [{ row, localId, local, decision }] : [];
    });
    const maps = await this.localReferences(
      spec,
      arrivals.filter(({ decision }) => decision.write === 'pulled').map(({ row }) => row)
    );
    const applied: AppliedRow[] = [];

    for (const slice of chunked(arrivals, ROWS_PER_SLICE)) {
      applied.push(...(await this.writeSlice(table, spec, slice, maps)));
      await yieldToUi();
    }

    return applied;
  }

  private decide(
    table: SyncedTableName,
    spec: SyncedTable,
    row: SyncRow,
    localId: string,
    local: TableRow | undefined,
    document: string,
    departures: ReadonlySet<string>
  ): PullDecision | null {
    const knownDocument = this.ledger.get(table, localId)?.document ?? NOWHERE;

    if (!local) {
      const wasDestroyedHere = spec.canBeDestroyed && knownDocument !== NOWHERE;
      return row.gone || wasDestroyedHere ? null : { write: 'pulled', document, resend: false };
    }

    return decidePull({
      local: {
        updatedAt: Number(local.updated_at),
        isGone: isGone(local),
        isClean: local._status === 'synced',
      },
      pulled: row,
      prefer: this.preference(table, row, local),
      document,
      knownDocument,
      hasLeftKnownDocument: departures.has(departure(table, row.id, knownDocument)),
      hasMoreColumns: sentColumns(columnsOf(table), spec).some(
        ({ name }) => row[name] != null && local[name] == null
      ),
    });
  }

  private preference(table: SyncedTableName, row: SyncRow, local: TableRow): Preference {
    if (this.isJoining && ACCOUNT_TABLES.includes(table)) {
      return 'pulled';
    }

    const isEverybodys = isSharedFoodId(row.id) || isBasicPortionId(row.id);

    if (!isEverybodys || row.gone || isGone(local)) {
      return 'newest';
    }

    if (isTouched(row) === isTouched(local)) {
      return isTouched(row) ? 'newest' : 'either';
    }

    return isTouched(row) ? 'pulled' : 'local';
  }

  private async noteDepartures(
    table: SyncedTableName,
    rows: SyncRow[],
    document: string
  ): Promise<void> {
    const localIds = await this.localIds(table, rows);
    await this.ledger.load(table, localIds.values());
    const left = [...localIds.values()].flatMap((localId) => {
      const entry = this.ledger.get(table, localId);
      return entry?.document === document ? [{ ...entry, document: NOWHERE }] : [];
    });
    await this.ledger.put(left);
  }

  private async localIds(table: SyncedTableName, rows: SyncRow[]): Promise<Map<string, string>> {
    if (rows.length === 0) {
      return new Map();
    }

    const { wireId } = syncedTable(table) as SyncedTable;

    if (wireId === 'currentUser') {
      const user = await UserService.getCurrentUser();
      return new Map(user ? rows.map(({ id }) => [id, user.id]) : []);
    }

    if (wireId === 'byType') {
      const inUse = new Map(
        newestPerKey(await readRows('settings', isLive), ({ type }) => String(type)).map((row) => [
          String(row.type),
          idOf(row),
        ])
      );
      return new Map(rows.map(({ id }) => [id, inUse.get(id) ?? randomUUID()]));
    }

    return this.wireIds.toLocal(
      table,
      rows.map(({ id }) => id)
    );
  }

  private async localReferences(spec: SyncedTable, rows: SyncRow[]): Promise<IdMaps> {
    const ids = emptyIdSets();

    for (const row of rows) {
      for (const [column, table] of Object.entries(spec.references ?? {})) {
        if (row[column] != null) {
          ids[table].add(String(row[column]));
        }
      }

      for (const column of spec.jsonColumns ?? []) {
        collectJsonIds(String(row[column] ?? ''), ids);
      }
    }

    const maps: IdMaps = {};

    for (const table of REFERENCED_TABLES) {
      maps[table] = await this.wireIds.toLocal(table, ids[table]);
    }

    return maps;
  }

  private async writeSlice(
    table: SyncedTableName,
    spec: SyncedTable,
    arrivals: Arrival[],
    maps: IdMaps
  ): Promise<AppliedRow[]> {
    const writes = await Promise.all(
      arrivals
        .filter(({ decision }) => decision.write !== 'nothing')
        .map((arrival) => this.prepareWrite(table, spec, arrival, maps))
    );
    const written = await this.commit(table, writes);
    const untouched = arrivals.filter(({ decision }) => decision.write === 'nothing');
    await markUnsynced(
      table,
      untouched.filter(({ decision }) => decision.resend).map(({ localId }) => localId)
    );
    await markSynced(
      table,
      untouched
        .filter(({ decision }) => !decision.resend)
        .map(({ local, localId }) => ({ id: localId, updated_at: Number(local?.updated_at) }))
    );
    await this.ledger.put(
      arrivals.map(({ row, localId, decision }): LedgerEntry => ({
        table,
        localId,
        wireId: row.id,
        document: decision.document,
      }))
    );
    const byLocalId = new Map(arrivals.map((arrival) => [arrival.localId, arrival]));

    return written.flatMap(({ id, change }) =>
      change === 'outbid'
        ? []
        : [
            {
              table,
              id,
              change,
              isFromAssistant: byLocalId.get(id)?.row.via === 'assistant',
            },
          ]
    );
  }

  private async prepareWrite(
    table: SyncedTableName,
    spec: SyncedTable,
    { row, localId, local, decision }: Arrival,
    maps: IdMaps
  ): Promise<Write> {
    const readAt = local ? Number(local.updated_at) : null;
    const status = { _status: decision.resend ? 'updated' : 'synced', _changed: '' };

    if (decision.write === 'outbid') {
      return {
        id: localId,
        raw: { ...local, ...status, updated_at: row.updated_at + 1 },
        readAt,
        change: 'outbid',
      };
    }

    if (row.gone) {
      const { updated_at } = row;
      return {
        id: localId,
        raw: { ...local, ...status, deleted_at: updated_at, updated_at },
        readAt,
        change: 'deleted',
      };
    }

    const pulled: TableRow = { ...row, ...referencedIds(spec, row, maps), id: localId };

    for (const column of spec.jsonColumns ?? []) {
      if (typeof pulled[column] === 'string') {
        pulled[column] = replaceJsonIds(pulled[column], maps);
      }
    }

    const whole = local ? keepOnThisPhone(columnsOf(table), spec, pulled, local) : pulled;

    return {
      id: localId,
      raw: { ...(await sealRow(table, whole)), ...status },
      readAt,
      change: local ? 'updated' : 'created',
    };
  }

  private async commit(table: SyncedTableName, writes: Write[]): Promise<Write[]> {
    if (writes.length === 0) {
      return [];
    }

    return database.write(async () => {
      const records = await fetchMapByIds<Model>(
        table,
        'id',
        writes.map(({ id }) => id)
      );
      const current = writes.filter(({ id, readAt }) => {
        const updatedAt = records.get(id)?._raw as { updated_at?: number } | undefined;
        return (updatedAt?.updated_at ?? null) === readAt;
      });

      for (const batch of chunked(current, MAX_BATCH_OPERATIONS)) {
        await commitPrepared(
          database,
          batch.flatMap(({ id }) => records.get(id) ?? []),
          () =>
            batch.map(({ id, raw, change }) =>
              prepareQuietWrite(table, records.get(id), raw, {
                isDestroyed: change === 'deleted' && !!syncedTable(table)?.canBeDestroyed,
              })
            )
        );
      }

      return current;
    });
  }
}
