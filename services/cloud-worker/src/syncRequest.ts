import {
  MAX_PUSHED_DOCUMENTS,
  MAX_PUSHED_ROWS,
  type PushedDocument,
  type SyncRequest,
} from '../../../utils/cloud/apiContract';
import { isDocumentKey } from '../../../utils/cloud/documentKeys';
import {
  type DocumentRows,
  GONE_REASONS,
  isRowId,
  type SyncRow,
} from '../../../utils/cloud/documentRows';
import { ApiError } from './http';

const KIND = /^[a-z][a-z_]{0,31}$/;
const TABLE = /^[a-z][a-z0-9_]{0,63}$/;
const COLUMN = TABLE;
const MAX_COLUMNS = 80;

type JsonObject = Record<string, unknown>;

const isObject = (value: unknown): value is JsonObject =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isText = (value: unknown, pattern: RegExp): value is string =>
  typeof value === 'string' && pattern.test(value);

function isTimeZone(value: unknown): value is string {
  if (typeof value !== 'string') {
    return false;
  }

  try {
    new Intl.DateTimeFormat('en-US', { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

function isRow(row: unknown): row is SyncRow {
  if (
    !isObject(row) ||
    typeof row.id !== 'string' ||
    !isRowId(row.id) ||
    !Number.isSafeInteger(row.updated_at) ||
    (row.gone !== undefined && !GONE_REASONS.includes(row.gone as never))
  ) {
    return false;
  }

  const entries = Object.entries(row);

  return (
    entries.length <= MAX_COLUMNS &&
    entries.every(([column, value]) => COLUMN.test(column) && !(value instanceof Object))
  );
}

const isKnownColumns = (value: unknown): value is SyncRequest['known_columns'] =>
  isObject(value) &&
  Object.entries(value).every(
    ([table, columns]) =>
      TABLE.test(table) &&
      Array.isArray(columns) &&
      columns.every((column) => isText(column, COLUMN))
  );

const isRows = (value: unknown): value is DocumentRows =>
  isObject(value) &&
  Object.entries(value).every(
    ([table, rows]) => TABLE.test(table) && Array.isArray(rows) && rows.every(isRow)
  );

const isPushedDocument = (value: unknown): value is PushedDocument =>
  isObject(value) &&
  isText(value.kind, KIND) &&
  typeof value.key === 'string' &&
  isDocumentKey(value.key) &&
  isRows(value.rows);

const rowCount = ({ rows }: PushedDocument): number =>
  Object.values(rows).reduce((sum, table) => sum + table.length, 0);

function isSyncRequest(body: unknown): body is SyncRequest {
  if (
    !isObject(body) ||
    !Number.isSafeInteger(body.since) ||
    (body.since as number) < 0 ||
    !isTimeZone(body.time_zone) ||
    !isKnownColumns(body.known_columns) ||
    !Array.isArray(body.documents) ||
    body.documents.length > MAX_PUSHED_DOCUMENTS ||
    !body.documents.every(isPushedDocument)
  ) {
    return false;
  }

  const addresses = new Set(body.documents.map(({ kind, key }) => `${kind}/${key}`));

  return (
    addresses.size === body.documents.length &&
    body.documents.reduce((sum, document) => sum + rowCount(document), 0) <= MAX_PUSHED_ROWS
  );
}

export function readSyncRequest(body: unknown): SyncRequest {
  if (!isSyncRequest(body)) {
    throw new ApiError('invalid_request');
  }

  return body;
}
