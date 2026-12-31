import { schema } from '@/database/schema';
import { foodBucket, isDocumentKey } from '@/utils/cloud/documentKeys';
import type { SyncRow } from '@/utils/cloud/documentRows';
import {
  SYNCED_TABLES,
  type SyncedTable,
  syncedTable,
  TABLE_RULES,
} from '@/utils/cloud/syncedTables';

const ID_COLUMNS = ['food_id', 'portion_id', 'food_portion_id', 'muscle_id'];
const CYCLE_TABLE = /^(menstrual_cycles|period_logs|cycle_.*)$/;

const columnsOf = (table: string): string[] => Object.keys(schema.tables[table]?.columns ?? {});

const synced = [...SYNCED_TABLES.entries()] as [string, SyncedTable][];

const place = (table: string, row: SyncRow) => syncedTable(table)!.place(row, undefined);

describe('TABLE_RULES', () => {
  it('has a rule for every table of the schema', () => {
    const missing = Object.keys(schema.tables).filter((table) => !(table in TABLE_RULES));

    expect(missing).toEqual([]);
  });

  it('has no rule for a table the schema does not have', () => {
    const unknown = Object.keys(TABLE_RULES).filter((table) => !(table in schema.tables));

    expect(unknown).toEqual([]);
  });

  it('keeps the menstrual cycle tables off the server', () => {
    expect(synced.map(([name]) => name).filter((name) => CYCLE_TABLE.test(name))).toEqual([]);
  });

  describe.each(synced)('synced table %s', (name, rule) => {
    it('can be ordered by time and deleted', () => {
      expect(columnsOf(name)).toContain('updated_at');

      if (!rule.canBeDestroyed) {
        expect(columnsOf(name)).toContain('deleted_at');
      }
    });

    it('names only columns and tables that exist', () => {
      const named = [
        ...Object.keys(rule.references ?? {}),
        ...(rule.jsonColumns ?? []),
        ...(rule.phoneOnly ?? []),
        ...(rule.mayHoldPictures ?? []),
        ...(rule.newestBy ? [rule.newestBy] : []),
        ...(rule.parent ? [rule.parent.column] : []),
      ];

      expect(named.filter((column) => !columnsOf(name).includes(column))).toEqual([]);

      if (rule.parent) {
        expect(Object.keys(schema.tables)).toContain(rule.parent.table);
      }
    });

    it('lists every food, portion and muscle id as a reference', () => {
      const unlisted = columnsOf(name).filter(
        (column) => ID_COLUMNS.includes(column) && !(column in (rule.references ?? {}))
      );

      expect(unlisted).toEqual([]);
    });
  });
});

describe('places', () => {
  const log = (date: number, timezone: string): SyncRow => ({
    id: 'log',
    updated_at: date,
    date,
    timezone,
  });

  it.each([
    ['23:30', Date.UTC(2026, 2, 10, 21, 30), '2026-03-10'],
    ['00:30', Date.UTC(2026, 2, 9, 22, 30), '2026-03-10'],
  ])('puts a log eaten at %s in +02:00 on its local day', (_, date, day) => {
    expect(place('nutrition_logs', log(date, '+02:00'))).toEqual({ kind: 'diary_day', key: day });
  });

  it('gives a row with an unreadable date a key that is refused', () => {
    const row = { id: 'log', updated_at: 1, date: 'soon', timezone: '+02:00' };
    const key = place('nutrition_logs', row)!.key;

    expect(isDocumentKey(key)).toBe(false);
  });

  const portion = (ownerType: string | null, ownerId: string | null): SyncRow => ({
    id: 'portion',
    updated_at: 1,
    owner_type: ownerType,
    owner_id: ownerId,
  });

  it('keeps the portion of a food with that food', () => {
    expect(place('food_portions', portion('food', 'oats'))).toEqual({
      kind: 'food',
      key: foodBucket('oats'),
    });
  });

  it('keeps the portion of a meal with that meal', () => {
    expect(place('food_portions', portion('meal', 'soup'))).toEqual({ kind: 'meal', key: 'soup' });
  });

  it('keeps a portion without an owner with all foods', () => {
    expect(place('food_portions', portion(null, null))).toEqual({ kind: 'food', key: 'all' });
  });
});
