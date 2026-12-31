/* eslint-disable no-relative-import-paths/no-relative-import-paths -- the Cloud Worker bundles a copy of this file and cannot resolve the `@/` alias. */
import { z } from 'zod';

import { isNestedTooDeep, parseBoundedJson } from '../cloud/boundedJson';
import { EATEN_GRAMS, GONE_REASONS, isRowId } from '../cloud/documentRows';
import { isRecord } from '../isRecord';
import { WORKOUT_SET_COMPLETION_STATUSES } from '../workoutSetCompletion';
import { type Column, columnsOf, isTable } from './columns';

export type Row = Record<string, unknown>;

export type RowSource = 'backup' | 'share' | 'sync';

export const MAX_COLUMNS = 80;
export const MAX_TEXT_LENGTH = 100_000;
const MAX_STORED_ID_LENGTH = 160;

const FIRST_DATE_MS = Date.UTC(1900, 0);
const END_OF_DATES_MS = Date.UTC(10_000, 0);
const DATE_COLUMN = /(^date|_at|_date|_from|_until|_start|_end|_birth)$/;
const COLUMN_NAME = /^[a-z][a-z0-9_]{0,63}$/;

export const isColumnName = (name: string): boolean =>
  COLUMN_NAME.test(name) && !(name in Object.prototype);

export const isDate = ({ name, type }: Column): boolean =>
  type === 'number' && DATE_COLUMN.test(name);

const isReadableText = (text: string): boolean =>
  !((text.startsWith('{') || text.startsWith('[')) && isNestedTooDeep(text));

function hasNoNegativeNutrient(json: string): boolean {
  const nutrients = parseBoundedJson(json);

  return (
    !isRecord(nutrients) ||
    Object.values(nutrients).every((nutrient) => typeof nutrient !== 'number' || nutrient >= 0)
  );
}

const amount = z.number().min(0).max(Number.MAX_SAFE_INTEGER);
const instant = z.number().min(FIRST_DATE_MS).lt(END_OF_DATES_MS);
const writtenAmount = z.union([
  amount,
  z.string().refine((text) => text.trim() !== '' && Number(text) >= 0),
]);
const perhapsSealedAmount = z.union([amount, z.string().refine((text) => !(Number(text) < 0))]);
const flag = z.boolean();
const flagFromSqlite = z.preprocess(
  (value) => (value === 0 || value === 1 ? value === 1 : value),
  flag
);
const text = z.string().refine(isReadableText);
const shortText = text.max(MAX_TEXT_LENGTH);

const SEALED_FOOD = [
  'logged_calories',
  'logged_protein',
  'logged_carbs',
  'logged_fat',
  'logged_fiber',
];
const SEALED_AMOUNTS: Readonly<
  Record<string, { columns: readonly string[]; inABackup: z.ZodType }>
> = {
  user_metrics: { columns: ['value'], inABackup: writtenAmount },
  nutrition_logs: { columns: SEALED_FOOD, inABackup: writtenAmount },
  saved_for_later_items: { columns: SEALED_FOOD, inABackup: perhapsSealedAmount },
};

const OWN_RULES: Readonly<Record<string, z.ZodType>> = {
  'workout_log_sets.completion_status': z.enum(WORKOUT_SET_COMPLETION_STATUSES),
  'workout_log_sets.difficulty_level': z.number().min(1).max(10),
};

const ALWAYS_IN_A_BACKUP: readonly string[] = ['workout_log_sets.completion_status'];

export const isNeededInABackup = (table: string, { name, isOptional }: Column): boolean =>
  !isOptional || ALWAYS_IN_A_BACKUP.includes(`${table}.${name}`);

function valueSchema(table: string, column: Column, source: RowSource): z.ZodType {
  const { name, type } = column;
  const isSync = source === 'sync';
  const ownRule = OWN_RULES[`${table}.${name}`];

  if (ownRule) {
    return ownRule;
  }

  const sealed = SEALED_AMOUNTS[table];

  if (sealed?.columns.includes(name)) {
    return isSync ? amount : sealed.inABackup;
  }

  if (type === 'boolean') {
    return isSync ? flag : flagFromSqlite;
  }

  if (type === 'number') {
    return isDate(column) ? instant : amount;
  }

  const words = isSync ? shortText : text;
  return name.endsWith('micros_json') ? words.refine(hasNoNegativeNutrient) : words;
}

const columnSchemas = (table: string, source: RowSource): Record<string, z.ZodType> =>
  Object.fromEntries(
    columnsOf(table).map((column) => {
      const value = valueSchema(table, column, source);
      const isNeeded = source === 'backup' && isNeededInABackup(table, column);
      return [column.name, isNeeded ? value : value.nullish()];
    })
  );

const storedRow = (table: string, source: RowSource): z.ZodType =>
  z.looseObject({
    ...columnSchemas(table, source),
    id: z.string().min(1).max(MAX_STORED_ID_LENGTH),
  });

const columnOfANewerApp = z.union([
  z.null(),
  flag,
  z.number().min(-Number.MAX_SAFE_INTEGER).max(Number.MAX_SAFE_INTEGER),
  shortText,
]);

const hasOnlyColumnNames = (row: unknown): boolean =>
  isRecord(row) && Object.keys(row).length <= MAX_COLUMNS && Object.keys(row).every(isColumnName);

const travellingRow = (table: string): z.ZodType =>
  z
    .unknown()
    .refine(hasOnlyColumnNames)
    .pipe(
      z
        .object({
          ...columnSchemas(table, 'sync'),
          ...(table === 'nutrition_logs' ? { [EATEN_GRAMS]: amount.optional() } : {}),
          id: z.string().refine(isRowId),
          updated_at: instant.int(),
          gone: z.enum(GONE_REASONS).optional(),
        })
        .catchall(columnOfANewerApp)
    );

const schemas = new Map<string, z.ZodType>();

export function rowSchema(table: string, source: RowSource): z.ZodType {
  const known = isTable(table) ? table : '';
  const name = `${source}/${known}`;
  const schema =
    schemas.get(name) ?? (source === 'sync' ? travellingRow(known) : storedRow(known, source));
  schemas.set(name, schema);
  return schema;
}

export const WHOLE_ROW = '';

export type RowReading = { row: Row } | { faults: string[] };

export function readRow(table: string, row: unknown, source: RowSource): RowReading {
  const { success, data, error } = rowSchema(table, source).safeParse(row);

  return success
    ? { row: data as Row }
    : { faults: [...new Set(error.issues.map(({ path }) => String(path[0] ?? WHOLE_ROW)))] };
}
