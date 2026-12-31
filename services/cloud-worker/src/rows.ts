import type { SyncRow } from '../../../utils/cloud/documentRows';
import { parseTimezoneOffsetMinutes } from '../../../utils/timezoneOffset';

const MINUTE_MS = 60_000;

export const VIA_ASSISTANT = 'assistant';

export const isLive = (row: SyncRow): boolean => row.gone === undefined && row.deleted_at == null;

export const figure = (row: SyncRow, column: string): number =>
  Math.max(0, Number(row[column] ?? 0));

export const words = (row: SyncRow, column: string): string => String(row[column] ?? '');

export const oneDecimal = (value: number): number => Math.round(value * 10) / 10;

export function wallClock(row: SyncRow, column: string): { day: string; time: string } {
  const offset = parseTimezoneOffsetMinutes(words(row, 'timezone')) ?? 0;
  const local = new Date(Number(row[column] ?? 0) + offset * MINUTE_MS).toISOString();

  return { day: local.slice(0, 10), time: local.slice(11, 16) };
}

export const changedAt = (row: SyncRow, now: number): number => Math.max(now, row.updated_at + 1);
