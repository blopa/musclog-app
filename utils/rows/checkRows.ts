/* eslint-disable no-relative-import-paths/no-relative-import-paths -- the Cloud Worker bundles a copy of this file and cannot resolve the `@/` alias. */
import { isRecord } from '../isRecord';
import { type Column, columnsOf } from './columns';
import { linkIn, linksOf, NEVER_LEFT_OUT } from './links';
import {
  isDate,
  isNeededInABackup,
  readRow,
  type Row,
  type RowSource,
  WHOLE_ROW,
} from './rowSchema';

export interface PlacedRow {
  table: string;
  row: unknown;
  isUnreadable?: boolean;
}

export interface CheckedRows {
  rows: (Row | null)[];
  tablesAtFault: string[];
  mended: { index: number; column: string; wasAbsent: boolean }[];
}

export interface CheckOptions {
  source: RowSource;
  mends: boolean;
  expects?: (table: string) => readonly string[];
  now?: number;
}

const CLOCKS: readonly string[] = ['created_at', 'updated_at', 'deleted_at'];
const IDENTITY: readonly string[] = ['id', 'gone', WHOLE_ROW];
const BLANK = { string: '', number: 0, boolean: false } as const;

export const isDeleted = (row: unknown): boolean =>
  isRecord(row) && (row.deleted_at != null || row.gone !== undefined);

const nameOf = (table: string, id: unknown): string => `${table}/${String(id)}`;

const absentColumns = (table: string, row: unknown, expected: readonly string[]): string[] =>
  isRecord(row) && !isDeleted(row)
    ? columnsOf(table)
        .filter(
          ({ name, isOptional }) => !isOptional && row[name] == null && expected.includes(name)
        )
        .map(({ name }) => name)
    : [];

function canBeBlank(table: string, column: Column, value: unknown): boolean {
  const bond = linkIn(table, column.name)?.bond;
  return value == null && !isDate(column) && bond !== 'partOf' && bond !== 'needs';
}

function mendedValue(
  table: string,
  column: Column,
  row: Row,
  now: number
): string | number | boolean | null | undefined {
  if (CLOCKS.includes(column.name)) {
    return now;
  }

  if (!isNeededInABackup(table, column)) {
    return null;
  }

  const isKeptAnyway = NEVER_LEFT_OUT.has(table) || isDeleted(row);
  return isKeptAnyway || canBeBlank(table, column, row[column.name])
    ? BLANK[column.type]
    : undefined;
}

function mendedRow(
  table: string,
  row: unknown,
  faults: readonly string[],
  { source, now = Date.now() }: CheckOptions
): Row | null {
  if (!isRecord(row) || faults.some((name) => IDENTITY.includes(name))) {
    return null;
  }

  const mended: Row = { ...row };

  for (const name of faults) {
    const column = columnsOf(table).find((known) => known.name === name);

    if (!column) {
      delete mended[name];
      continue;
    }

    const value = mendedValue(table, column, row, now);

    if (value === undefined) {
      return null;
    }

    mended[name] = value;
  }

  const reading = readRow(table, mended, source);
  return 'row' in reading ? reading.row : null;
}

function indexBy(placed: readonly PlacedRow[], names: (entry: PlacedRow) => string[]) {
  const indexes = new Map<string, number[]>();

  placed.forEach((entry, index) => {
    for (const name of names(entry)) {
      const known = indexes.get(name);

      if (known) {
        known.push(index);
      } else {
        indexes.set(name, [index]);
      }
    }
  });

  return indexes;
}

const hasUsableId = (row: unknown): row is Row & { id: string } =>
  isRecord(row) && typeof row.id === 'string' && row.id !== '';

function withoutLinksTo(name: string, table: string, row: Row): Row {
  const cleared = linksOf(table, row)
    .filter(({ to, id }) => nameOf(to, id) === name)
    .map(({ column }) => {
      const isOptional = columnsOf(table).find((known) => known.name === column)?.isOptional;
      return [column, isOptional ? null : ''];
    });

  return { ...row, ...Object.fromEntries(cleared) };
}

function leaveOutWhatDependsOnThem(
  placed: readonly PlacedRow[],
  rows: (Row | null)[],
  source: RowSource
): void {
  const byName = indexBy(placed, ({ table, row }) =>
    hasUsableId(row) ? [nameOf(table, row.id)] : []
  );
  const pointingAt = indexBy(placed, ({ table, row }) =>
    isRecord(row) ? linksOf(table, row).map(({ to, id }) => nameOf(to, id)) : []
  );
  const waiting: string[] = [];
  const isLive = (name: string): boolean =>
    (byName.get(name) ?? []).some((index) => !isDeleted(placed[index]?.row));

  const leaveOut = (index: number, { table, row }: PlacedRow) => {
    rows[index] = null;

    if (hasUsableId(row)) {
      waiting.push(nameOf(table, row.id));
    }

    if (isRecord(row) && !isDeleted(row)) {
      const wholes = linksOf(table, row)
        .filter(({ bond }) => bond === 'partOf')
        .map(({ to, id }) => nameOf(to, id));
      waiting.push(...wholes.filter(isLive));
    }
  };

  const tablesWithALostId = new Set(
    placed
      .filter(({ row }, index) => rows[index] === null && !hasUsableId(row))
      .map(({ table }) => table)
  );

  if (tablesWithALostId.size > 0) {
    const isLost = (name: string) =>
      !byName.has(name) && tablesWithALostId.has(name.slice(0, name.indexOf('/')));
    waiting.push(...[...pointingAt.keys()].filter(isLost));
  }

  placed.forEach((entry, index) => rows[index] === null && leaveOut(index, entry));
  const done = new Set<string>();

  for (let name = waiting.pop(); name !== undefined; name = waiting.pop()) {
    if (done.has(name)) {
      continue;
    }

    done.add(name);

    for (const index of [...(byName.get(name) ?? []), ...(pointingAt.get(name) ?? [])]) {
      const row = rows[index];
      const entry = placed[index];

      if (!row || !entry) {
        continue;
      }

      const isMerelyMentioning = linksOf(entry.table, row)
        .filter(({ to, id }) => nameOf(to, id) === name)
        .every(({ bond }) => bond === 'mentions');

      if (nameOf(entry.table, row.id) === name || !isMerelyMentioning) {
        leaveOut(index, entry);
      } else if (source === 'backup') {
        rows[index] = withoutLinksTo(name, entry.table, row);
      }
    }
  }
}

export function checkRows(placed: readonly PlacedRow[], options: CheckOptions): CheckedRows {
  const { source, mends, expects } = options;
  const tablesAtFault = new Set<string>();
  const mended: CheckedRows['mended'] = [];

  const rows = placed.map(({ table, row, isUnreadable }, index): Row | null => {
    if (isUnreadable) {
      tablesAtFault.add(table);
      return null;
    }

    const reading = readRow(table, row, source);
    const absent = absentColumns(table, row, expects?.(table) ?? []);

    if ('row' in reading && absent.length === 0) {
      return reading.row;
    }

    const faults = 'faults' in reading ? [...reading.faults, ...absent] : absent;
    const repaired = mends ? mendedRow(table, row, faults, options) : null;

    if (repaired) {
      faults.forEach((column) =>
        mended.push({ index, column, wasAbsent: (row as Row)[column] === undefined })
      );
    } else {
      tablesAtFault.add(table);
    }

    return repaired;
  });

  if (tablesAtFault.size > 0) {
    leaveOutWhatDependsOnThem(placed, rows, source);
  }

  return { rows, tablesAtFault: [...tablesAtFault], mended };
}
