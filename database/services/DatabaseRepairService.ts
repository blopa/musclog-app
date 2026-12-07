import { Model, Q } from '@nozbe/watermelondb';
import { Platform } from 'react-native';

import { type ChildSpec, type TableGroupDescriptor } from '@/constants/database';
import { database } from '@/database/database-instance';
// All raw reads here go through WatermelonDB's own connection: opening a
// second SQLite library on the file and closing it would unlink the live WAL
// (see wmdbRaw.ts). Corruption errors are per-statement, so the connection
// itself remains usable for these queries.
import { fetchByIds } from '@/database/queryByIds';
import { rawQueryViaWatermelon } from '@/database/wmdbRaw';
import { deleteBleDataPointsFiles } from '@/utils/bleWorkoutDataStorage';
import { handleError } from '@/utils/handleError';

type IntegrityIssue = {
  table: string;
  message: string;
  rowId?: number;
};

export interface DatabaseRepairResult {
  attempted: boolean;
  repaired: boolean;
  reindexed: boolean;
  deletedRootIds: string[];
  issues: IntegrityIssue[];
}

type LookupStep = {
  table: string;
  selectCol: string;
  whereCol: 'rowid' | 'id';
};

function formatUnknownError(error: unknown): string {
  if (error instanceof Error) {
    return `${error.name}: ${error.message}`;
  }

  if (typeof error === 'string') {
    return error;
  }

  return JSON.stringify(error);
}

function buildResolutionChains(descriptor: TableGroupDescriptor): Map<string, LookupStep[]> {
  const chains = new Map<string, LookupStep[]>();

  chains.set(descriptor.rootTable, [
    { table: descriptor.rootTable, selectCol: 'id', whereCol: 'rowid' },
  ]);

  function traverse(specs: ChildSpec[], ancestorSteps: LookupStep[]): void {
    for (const spec of specs) {
      chains.set(spec.table, [
        { table: spec.table, selectCol: spec.fkColumn, whereCol: 'rowid' },
        ...ancestorSteps,
      ]);

      if (spec.children?.length) {
        traverse(spec.children, [
          { table: spec.table, selectCol: spec.fkColumn, whereCol: 'id' },
          ...ancestorSteps,
        ]);
      }
    }
  }

  traverse(descriptor.children, []);
  return chains;
}

function escapeId(identifier: string): string {
  return `"${identifier.replace(/"/g, '""')}"`;
}

function isLikelyCorruptionError(error: unknown): boolean {
  const message = formatUnknownError(error);

  return [
    'SQLITE_IOERR_SHORT_READ',
    'SQLiteDiskIOException',
    'database disk image is malformed',
    'SQLITE_CORRUPT',
    'SQLITE_NOTADB',
    'database or disk is full',
    'code 522',
  ].some((needle) => message.includes(needle));
}

function readSingleColumnValue(row: Record<string, unknown> | undefined): string | null {
  if (!row) {
    return null;
  }

  const value = Object.values(row)[0];
  if (value == null) {
    return null;
  }

  return String(value);
}

function parseIntegrityIssue(table: string, message: string): IntegrityIssue {
  const rowMatch = message.match(/\brow\s+(\d+)\s+/i);
  return {
    table,
    message,
    rowId: rowMatch ? Number(rowMatch[1]) : undefined,
  };
}

// Runs a single full PRAGMA integrity_check and filters to issues that mention
// one of the watched tables. PRAGMA integrity_check(N) only accepts an integer;
// table-name arguments are not valid SQLite syntax.
//
// SQLite sometimes reports corruption via page numbers or index names that don't
// directly contain the table name (e.g. "on page 42" with no table reference).
// Those rows are still returned — attributed to the root table with no rowId —
// so the caller knows repair is needed even if we can't resolve a specific record.
async function collectIntegrityIssues(
  watchedTables: ReadonlySet<string>,
  rootTable: string
): Promise<IntegrityIssue[]> {
  try {
    const rows = await rawQueryViaWatermelon('PRAGMA integrity_check;');
    const issues: IntegrityIssue[] = [];

    for (const row of rows) {
      const message = readSingleColumnValue(row);
      if (!message || message === 'ok') {
        continue;
      }

      const matchedTable = [...watchedTables].find((t) => message.includes(t));
      if (matchedTable) {
        issues.push(parseIntegrityIssue(matchedTable, message));
      } else {
        issues.push({ table: rootTable, message });
      }
    }

    return issues;
  } catch (error) {
    return [
      {
        table: rootTable,
        message: formatUnknownError(error),
      },
    ];
  }
}

async function querySingleValue(
  sql: string,
  args: (string | number | boolean | null)[]
): Promise<string | null> {
  try {
    const rows = await rawQueryViaWatermelon(sql, args);
    return readSingleColumnValue(rows[0]);
  } catch {
    return null;
  }
}

async function resolveRootIdsFromIssues(
  issues: IntegrityIssue[],
  chains: Map<string, LookupStep[]>
): Promise<string[]> {
  const rootIds = new Set<string>();

  for (const issue of issues) {
    if (issue.rowId == null) {
      continue;
    }

    const chain = chains.get(issue.table);
    if (!chain) {
      continue;
    }

    let currentValue: string | number = issue.rowId;
    let failed = false;

    for (const step of chain) {
      const result = await querySingleValue(
        `SELECT ${escapeId(step.selectCol)} FROM ${escapeId(step.table)} WHERE ${escapeId(step.whereCol)} = ? LIMIT 1`,
        [currentValue]
      );

      if (!result) {
        failed = true;
        break;
      }

      currentValue = result;
    }

    if (!failed && currentValue != null) {
      rootIds.add(String(currentValue));
    }
  }

  return [...rootIds];
}

async function reindexTables(tableNames: readonly string[]): Promise<boolean> {
  try {
    await database.adapter.unsafeExecute({
      sqls: tableNames.map((table) => [`REINDEX ${escapeId(table)}`, []]),
    });
    return true;
  } catch (error) {
    void handleError(error, 'DatabaseRepairService.reindexTables');
    return false;
  }
}

async function cascadeMarkDeleted(
  writer: Parameters<Parameters<typeof database.write>[0]>[0],
  records: Model[],
  childSpecs: ChildSpec[],
  collectByTable?: Map<string, string[]>
): Promise<void> {
  if (records.length === 0) {
    return;
  }

  const recordIds = records.map((r) => r.id);

  for (const spec of childSpecs) {
    const children = await fetchByIds<Model>(
      spec.table,
      spec.fkColumn,
      recordIds,
      Q.where('deleted_at', Q.eq(null))
    );

    await cascadeMarkDeleted(writer, children, spec.children ?? [], collectByTable);
  }

  for (const record of records) {
    if (collectByTable) {
      const table = (record.constructor as typeof Model).table;
      const arr = collectByTable.get(table);
      if (arr) {
        arr.push(record.id);
      } else {
        collectByTable.set(table, [record.id]);
      }
    }

    await writer.callWriter(() => record.markAsDeleted());
  }
}

async function softDeleteRootRecords(
  rootIds: string[],
  descriptor: TableGroupDescriptor
): Promise<string[]> {
  const uniqueIds = [...new Set(rootIds)].filter(Boolean);
  if (uniqueIds.length === 0) {
    return [];
  }

  const deletedIds: string[] = [];

  for (const rootId of uniqueIds) {
    const collectByTable = new Map<string, string[]>();
    try {
      await database.write(async (writer) => {
        const rootRecord = await database.get<Model>(descriptor.rootTable).find(rootId);

        for (const childSpec of descriptor.children) {
          const children = await database
            .get<Model>(childSpec.table)
            .query(Q.where(childSpec.fkColumn, rootId), Q.where('deleted_at', Q.eq(null)))
            .fetch();

          await cascadeMarkDeleted(writer, children, childSpec.children ?? [], collectByTable);
        }

        await writer.callWriter(() => rootRecord.markAsDeleted());
      });
      deletedIds.push(rootId);

      const deletedSetIds = collectByTable.get('workout_log_sets') ?? [];
      void deleteBleDataPointsFiles(deletedSetIds).catch(() => {});
    } catch (error) {
      void handleError(error, 'DatabaseRepairService.softDeleteRootRecords');
    }
  }

  return deletedIds;
}

function allTablesInDescriptor(descriptor: TableGroupDescriptor): string[] {
  const tables: string[] = [descriptor.rootTable];

  function collect(specs: ChildSpec[]): void {
    for (const spec of specs) {
      tables.push(spec.table);
      if (spec.children?.length) {
        collect(spec.children);
      }
    }
  }

  collect(descriptor.children);
  return tables;
}

async function runRepair(
  error: unknown,
  descriptor: TableGroupDescriptor
): Promise<DatabaseRepairResult> {
  const result: DatabaseRepairResult = {
    attempted: true,
    repaired: false,
    reindexed: false,
    deletedRootIds: [],
    issues: [],
  };

  if (!isLikelyCorruptionError(error)) {
    result.attempted = false;
    return result;
  }

  if (Platform.OS === 'web') {
    return result;
  }

  const tables = allTablesInDescriptor(descriptor);
  const watchedTables = new Set(tables);
  const chains = buildResolutionChains(descriptor);

  const initialIssues = await collectIntegrityIssues(watchedTables, descriptor.rootTable);
  result.issues = initialIssues;

  result.reindexed = await reindexTables(tables);

  const postReindexIssues = await collectIntegrityIssues(watchedTables, descriptor.rootTable);
  if (postReindexIssues.length === 0) {
    result.repaired = true;
    return result;
  }

  const rootIdsToDelete = await resolveRootIdsFromIssues(postReindexIssues, chains);

  if (rootIdsToDelete.length === 0) {
    return result;
  }

  result.deletedRootIds = await softDeleteRootRecords(rootIdsToDelete, descriptor);

  result.reindexed = (await reindexTables(tables)) || result.reindexed;

  const finalIssues = await collectIntegrityIssues(watchedTables, descriptor.rootTable);
  result.repaired = finalIssues.length === 0;
  result.issues = finalIssues.length > 0 ? finalIssues : postReindexIssues;

  return result;
}

const repairsInFlight = new Map<string, Promise<DatabaseRepairResult>>();

export class DatabaseRepairService {
  static async repairIfNeeded(
    error: unknown,
    descriptor: TableGroupDescriptor
  ): Promise<DatabaseRepairResult> {
    if (!isLikelyCorruptionError(error)) {
      return {
        attempted: false,
        repaired: false,
        reindexed: false,
        deletedRootIds: [],
        issues: [],
      };
    }

    const key = descriptor.rootTable;
    const existing = repairsInFlight.get(key);
    if (existing) {
      return existing;
    }

    const promise = runRepair(error, descriptor)
      .catch((repairError) => {
        void handleError(repairError, 'DatabaseRepairService.repairIfNeeded');
        return {
          attempted: true,
          repaired: false,
          reindexed: false,
          deletedRootIds: [],
          issues: [],
        };
      })
      .finally(() => {
        repairsInFlight.delete(key);
      });

    repairsInFlight.set(key, promise);
    return promise;
  }
}

type RepairRetryOptions = {
  onRepaired?: (deletedRootIds: string[]) => Promise<void>;
};

export async function withRepair<T>(
  descriptors: TableGroupDescriptor | readonly TableGroupDescriptor[],
  run: () => Promise<T>,
  { onRepaired }: RepairRetryOptions = {}
): Promise<T> {
  try {
    return await run();
  } catch (error) {
    const repairs = await Promise.all(
      [descriptors]
        .flat()
        .map((descriptor) => DatabaseRepairService.repairIfNeeded(error, descriptor))
    );

    const changedSomething = repairs.some(
      (repair) => repair.attempted && (repair.reindexed || repair.deletedRootIds.length > 0)
    );

    if (!changedSomething) {
      throw error;
    }

    await onRepaired?.(repairs.flatMap((repair) => repair.deletedRootIds));

    try {
      return await run();
    } catch (retryError) {
      void handleError(retryError, 'DatabaseRepairService.withRepair');
      throw error;
    }
  }
}
