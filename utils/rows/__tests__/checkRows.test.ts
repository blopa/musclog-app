import { databaseColumns } from '@/scripts/generate-database-columns';

import { checkRows, type CheckOptions, type PlacedRow } from '../checkRows';
import { columnsOf, TABLE_NAMES } from '../columns';
import { LINKS, NEVER_LEFT_OUT } from '../links';
import { MAX_COLUMNS, MAX_TEXT_LENGTH, readRow, type Row } from '../rowSchema';
import { goodRow } from './wholeDatabase';

const NOW = Date.UTC(2026, 0, 15);
const BACKUP: CheckOptions = { source: 'backup', mends: true, now: NOW };
const SERVER: CheckOptions = { source: 'sync', mends: false };

const nested = (depth: number) => `${'['.repeat(depth)}${']'.repeat(depth)}`;
const isGood = (table: string, row: unknown, source: 'backup' | 'share' | 'sync') =>
  'row' in readRow(table, row, source);

const place = (table: string, ...rows: Row[]): PlacedRow[] => rows.map((row) => ({ table, row }));
const kept = (placed: PlacedRow[], options: CheckOptions) =>
  checkRows(placed, options).rows.flatMap((row) => (row ? [row.id] : []));

describe('the column list', () => {
  it('is what database/schema.ts declares (npm run generate-database-columns)', () => {
    expect(jest.requireActual('@/data/databaseColumns.json')).toEqual(databaseColumns());
  });

  it('says for every column that names another record what it points at', () => {
    const undecided = TABLE_NAMES.flatMap((table) =>
      columnsOf(table)
        .filter(({ name }) => name.endsWith('_id') && LINKS[table]?.[name] === undefined)
        .map(({ name }) => `${table}.${name}`)
    );

    expect(undecided).toEqual([]);
  });

  it('links only columns and tables that exist', () => {
    const wrong = Object.entries(LINKS).flatMap(([table, links]) =>
      Object.entries(links)
        .filter(
          ([column, link]) =>
            !columnsOf(table).some(({ name }) => name === column) ||
            (link !== null && !TABLE_NAMES.includes(link.to))
        )
        .map(([column]) => `${table}.${column}`)
    );

    expect(wrong).toEqual([]);
    expect(TABLE_NAMES).toEqual(expect.arrayContaining([...NEVER_LEFT_OUT]));
  });
});

describe('a value that can be right', () => {
  const food = goodRow('foods');

  it.each([
    ['an ordinary row', {}],
    ['a birthday before 1970', { created_at: Date.UTC(1950, 4, 2) }],
    ['a date in the year 3000', { created_at: Date.UTC(3000, 0) }],
    ['zero', { calories: 0, micros_json: '{"iron":0}' }],
    ['an empty optional column', { brand: null }],
  ])('accepts %s everywhere', (_, columns) => {
    for (const source of ['backup', 'share', 'sync'] as const) {
      expect(isGood('foods', { ...food, ...columns }, source)).toBe(true);
    }
  });

  it.each([
    ['negative calories', { calories: -1 }],
    ['a negative nutrient in a list', { micros_json: '{"iron":-2}' }],
    ['an infinite number', { calories: Infinity }],
    ['a number past exact integers', { calories: 1e300 }],
    ['text where a number belongs', { calories: '70' }],
    ['a number where text belongs', { name: 7 }],
    ['a date before 1900', { created_at: Date.UTC(-3000, 0) }],
    ['a date past the year 9999', { created_at: Date.UTC(10_000, 0) }],
    ['JSON nested too deep', { labels_json: nested(33) }],
    ['a list where text belongs', { name: ['Eggs'] }],
    ['a yes or no that is neither', { is_favorite: 7 }],
    ['no id', { id: '' }],
  ])('refuses %s everywhere', (_, columns) => {
    for (const source of ['backup', 'share', 'sync'] as const) {
      expect(isGood('foods', { ...food, ...columns }, source)).toBe(false);
    }
  });

  it('reads the 0 and 1 of SQLite as no and yes, but not over the network', () => {
    expect(readRow('foods', { ...food, is_favorite: 1 }, 'backup')).toEqual({
      row: expect.objectContaining({ is_favorite: true }),
    });
    expect(isGood('foods', { ...food, is_favorite: 1 }, 'sync')).toBe(false);
  });

  it('takes an amount from a backup as text when it is a number, and only a number over the network', () => {
    const weighIn = goodRow('user_metrics');

    expect(isGood('user_metrics', { ...weighIn, value: '80.5' }, 'backup')).toBe(true);
    expect(isGood('user_metrics', { ...weighIn, value: '-80' }, 'backup')).toBe(false);
    expect(isGood('user_metrics', { ...weighIn, value: 'sealed text' }, 'backup')).toBe(false);
    expect(isGood('user_metrics', { ...weighIn, value: '80.5' }, 'sync')).toBe(false);
  });

  it('lets a food saved for later stay encrypted in an old backup', () => {
    const item = goodRow('saved_for_later_items');

    expect(isGood('saved_for_later_items', { ...item, logged_fat: 'sealed text' }, 'backup')).toBe(
      true
    );
    expect(isGood('saved_for_later_items', { ...item, logged_fat: '-3' }, 'backup')).toBe(false);
    expect(isGood('saved_for_later_items', { ...item, logged_fat: 'sealed text' }, 'sync')).toBe(
      false
    );
  });

  it('caps text only over the network, where a photo never travels', () => {
    const photo = { ...food, image_url: 'a'.repeat(MAX_TEXT_LENGTH + 1) };

    expect(isGood('foods', photo, 'backup')).toBe(true);
    expect(isGood('foods', photo, 'sync')).toBe(false);
  });

  it('lets a table and a column of a newer app travel, within limits', () => {
    const row = { id: 'a', updated_at: NOW };

    expect(isGood('foods', { ...food, a_new_column: 'x' }, 'sync')).toBe(true);
    expect(isGood('foods', { ...food, a_new_column: { deep: 1 } }, 'sync')).toBe(false);
    expect(isGood('a_new_table', { ...row, offset: -3 }, 'sync')).toBe(true);
    expect(isGood('a_new_table', { ...row, constructor: 'x' }, 'sync')).toBe(false);
    expect(isGood('a_new_table', { ...row, 'Bad Name': 'x' }, 'sync')).toBe(false);
    expect(
      isGood(
        'a_new_table',
        {
          ...row,
          ...Object.fromEntries(Array.from({ length: MAX_COLUMNS }, (_, i) => [`c${i}`, i])),
        },
        'sync'
      )
    ).toBe(false);
    expect(isGood('foods', JSON.parse('{"id":"a","updated_at":1,"__proto__":{}}'), 'sync')).toBe(
      false
    );
  });
});

describe('what happens to a row with a wrong value', () => {
  const log = goodRow('workout_logs', { id: 'w1' });
  const exercise = goodRow('workout_log_exercises', { id: 'e1', workout_log_id: 'w1' });
  const set = (id: string, columns: Row = {}) =>
    goodRow('workout_log_sets', { id, log_exercise_id: 'e1', ...columns });
  const other = goodRow('workout_logs', { id: 'w2' });

  it('a wrong set takes its whole workout with it and no other', () => {
    const placed = [
      ...place('workout_logs', log, other),
      ...place('workout_log_exercises', exercise),
      ...place('workout_log_sets', set('s1'), set('s2', { weight: -80 })),
    ];

    for (const options of [BACKUP, SERVER]) {
      expect(kept(placed, options)).toEqual(['w2']);
      expect(checkRows(placed, options).tablesAtFault).toEqual(['workout_log_sets']);
    }
  });

  it('a wrong set that was deleted takes nothing with it', () => {
    const deleted = set('s2', { completion_status: 'nonsense', deleted_at: NOW });
    const placed = [
      ...place('workout_logs', log),
      ...place('workout_log_exercises', exercise),
      ...place('workout_log_sets', set('s1'), deleted),
    ];

    expect(kept(placed, BACKUP)).toEqual(['w1', 'e1', 's1']);
  });

  it('a wrong detail is cleared and the record stays', () => {
    const { rows, mended } = checkRows(place('workout_logs', { ...log, notes: 5 }), BACKUP);

    expect(rows).toEqual([expect.objectContaining({ id: 'w1', notes: null })]);
    expect(mended).toEqual([{ index: 0, column: 'notes', wasAbsent: false }]);
  });

  it('a wrong time of change becomes now, and a deleted record stays deleted', () => {
    const { rows } = checkRows(
      place('notes', goodRow('notes', { updated_at: 'now', deleted_at: 'yesterday' })),
      BACKUP
    );

    expect(rows).toEqual([expect.objectContaining({ updated_at: NOW, deleted_at: NOW })]);
  });

  it('a wrong food is repaired, because diary entries and meals stand on it', () => {
    const food = goodRow('foods', { id: 'f1', calories: -5, name: 'Rice' });
    const { rows } = checkRows(
      [
        ...place('foods', food),
        ...place('meals', goodRow('meals', { id: 'm1' })),
        ...place('meal_foods', goodRow('meal_foods', { id: 'mf', meal_id: 'm1', food_id: 'f1' })),
      ],
      BACKUP
    );

    expect(rows[0]).toMatchObject({ id: 'f1', calories: 0, name: 'Rice' });
    expect(rows).not.toContain(null);
  });

  it('a recipe goes when a recipe inside it goes', () => {
    const placed = [
      ...place('meals', goodRow('meals', { id: 'sauce' }), goodRow('meals', { id: 'pasta' })),
      ...place('meal_foods', goodRow('meal_foods', { id: 'x', meal_id: 'sauce', amount: -1 })),
      ...place(
        'meal_subrecipes',
        goodRow('meal_subrecipes', { id: 'y', meal_id: 'pasta', subrecipe_meal_id: 'sauce' })
      ),
      ...place('meals', goodRow('meals', { id: 'salad' })),
    ];

    expect(kept(placed, BACKUP)).toEqual(['salad']);
  });

  it('a session stays when the workout it was started from goes, and no longer points at it', () => {
    const { rows } = checkRows(
      [
        ...place('workout_templates', goodRow('workout_templates', { id: 't1' })),
        ...place(
          'workout_template_exercises',
          goodRow('workout_template_exercises', {
            id: 'te1',
            template_id: 't1',
            exercise_order: -1,
          })
        ),
        ...place('workout_logs', { ...log, template_id: 't1' }),
        ...place('workout_log_exercises', { ...exercise, template_exercise_id: 'te1' }),
      ],
      BACKUP
    );

    expect(rows).toEqual([
      null,
      null,
      expect.objectContaining({ id: 'w1', template_id: '' }),
      expect.objectContaining({ id: 'e1', template_exercise_id: null }),
    ]);
  });

  it('between phones a session keeps pointing at what was left out, which may still arrive', () => {
    const { rows } = checkRows(
      [
        ...place('workout_templates', goodRow('workout_templates', { id: 't1', name: 7 })),
        ...place('workout_logs', { ...log, template_id: 't1' }),
      ],
      { source: 'sync', mends: false }
    );

    expect(rows).toEqual([null, expect.objectContaining({ id: 'w1', template_id: 't1' })]);
  });

  it('the server repairs nothing and never touches what it keeps', () => {
    const wrong = goodRow('foods', { id: 'f1', brand: 5 });

    expect(checkRows(place('foods', wrong, goodRow('foods', { id: 'f2' })), SERVER).rows).toEqual([
      null,
      goodRow('foods', { id: 'f2' }),
    ]);
  });

  it('misses a column only when the sender says it knows that column', () => {
    const { calories, ...withoutCalories } = goodRow('foods');
    const placed = place('foods', withoutCalories);

    expect(checkRows(placed, SERVER).rows).toEqual([withoutCalories]);
    expect(checkRows(placed, { ...SERVER, expects: () => ['calories'] }).rows).toEqual([null]);
    expect(
      checkRows(placed, { source: 'sync', mends: true, expects: () => ['calories'] }).rows
    ).toEqual([{ ...withoutCalories, calories: 0 }]);
  });

  it('a row that is not a row is left out alone', () => {
    const placed = [...place('notes', goodRow('notes')), { table: 'notes', row: null }];

    expect(kept(placed, BACKUP)).toEqual([goodRow('notes').id]);
  });
});
