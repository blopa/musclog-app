import { columnsOf, TABLE_NAMES } from '../columns';
import type { PlacedRow } from '../checkRows';
import { linkIn } from '../links';
import { isDate, type Row } from '../rowSchema';

const WHEN = Date.UTC(2026, 0, 2, 9);

const STORED_ENCRYPTED = /^(user_metrics\.value|\w+\.logged_(calories|protein|carbs|fat|fiber))$/;

export const idIn = (table: string): string => `${table}-row`;

export function goodRow(table: string, overrides: Row = {}): Row {
  const columns = columnsOf(table)
    .filter(({ isOptional }) => !isOptional)
    .map((column) => {
      const { name, type } = column;
      const link = linkIn(table, name);

      if (link) {
        return [name, idIn(link.to)];
      }

      if (type === 'number' || STORED_ENCRYPTED.test(`${table}.${name}`)) {
        return [name, isDate(column) ? WHEN : 1];
      }

      return [name, type === 'boolean' ? false : 'text'];
    });

  return {
    ...Object.fromEntries(columns),
    ...(table === 'workout_log_sets' ? { completion_status: 'performed' } : {}),
    id: idIn(table),
    ...overrides,
  };
}

export function wholeDatabase(): PlacedRow[] {
  return TABLE_NAMES.map((table) => {
    const links = Object.fromEntries(
      columnsOf(table).flatMap(({ name }) => {
        const link = linkIn(table, name);
        return link && link.to !== table ? [[name, idIn(link.to)]] : [];
      })
    );

    return { table, row: goodRow(table, links) };
  });
}
