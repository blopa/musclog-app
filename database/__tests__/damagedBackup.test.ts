import { type BackupContents, readBackup } from '@/database/backupFile';
import { schema } from '@/database/schema';
import { wholeDatabase } from '@/utils/rows/__tests__/wholeDatabase';
import { columnsOf, TABLE_NAMES } from '@/utils/rows/columns';
import type { Damage } from '@/utils/rows/damage';
import { linkIn, linksOf, NEVER_LEFT_OUT } from '@/utils/rows/links';
import type { Row } from '@/utils/rows/rowSchema';

type Tables = Record<string, unknown[]>;

const healthyTables = (): Record<string, Row[]> =>
  Object.fromEntries(wholeDatabase().map(({ table, row }) => [table, [row as Row]]));

function read(tables: Tables, version = schema.version) {
  const reading = readBackup({ _exportVersion: version, ...tables });

  if ('problems' in reading) {
    throw new Error(reading.problems.join());
  }

  return reading;
}

const withWrong = (table: string, columns: Row): Tables => {
  const tables = healthyTables();
  return { ...tables, [table]: [{ ...tables[table][0], ...columns }] };
};

const WRONG_VALUE = { string: true, number: 'a lot', boolean: 'maybe' } as const;

const everyColumn = TABLE_NAMES.flatMap((table) =>
  [{ name: 'id', type: 'string' as const }, ...columnsOf(table)].map(({ name, type }) => ({
    table,
    column: name,
    wrong: WRONG_VALUE[type],
  }))
);

function pointersAtNothing({ tables }: BackupContents): string[] {
  const present = new Set(
    Object.entries(tables).flatMap(([table, rows]) => rows.map(({ id }) => `${table}/${id}`))
  );

  return Object.entries(tables).flatMap(([table, rows]) =>
    rows.flatMap((row) =>
      linksOf(table, row)
        .filter(({ to, id }) => !present.has(`${to}/${id}`))
        .map(({ column }) => `${table}.${column}`)
    )
  );
}

const PARTS = {
  meals: ['meal_foods', 'meal_subrecipes'],
  workout_logs: ['workout_log_exercises', 'workout_log_sets'],
  workout_templates: ['workout_template_exercises', 'workout_template_sets'],
  saved_for_later_groups: ['saved_for_later_items'],
};

describe('a backup with one wrong value', () => {
  it('starts from a whole database in which everything is sound', () => {
    const { backup, damage } = read(healthyTables());

    expect(damage).toBeNull();
    expect(Object.keys(backup.tables).sort()).toEqual([...TABLE_NAMES].sort());
    expect(pointersAtNothing(backup)).toEqual([]);
  });

  it.each(TABLE_NAMES)(
    'in any column of %s leaves nothing pointing at nothing, and is told',
    (broken) => {
      for (const { table, column, wrong } of everyColumn.filter(
        (entry) => entry.table === broken
      )) {
        const { backup, damage } = read(withWrong(table, { [column]: wrong }));

        expect({ column, isTold: damage !== null }).toEqual({
          column,
          isTold: column !== 'deleted_at',
        });
        expect({ column, loose: pointersAtNothing(backup) }).toEqual({ column, loose: [] });

        if (linkIn(table, column)?.bond === 'partOf') {
          continue;
        }

        for (const [whole, parts] of Object.entries(PARTS)) {
          const present = [whole, ...parts].map((name) => (backup.tables[name] ?? []).length);
          expect({ column, whole, isAllOrNothing: new Set(present).size === 1 }).toEqual({
            column,
            whole,
            isAllOrNothing: true,
          });
        }
      }
    }
  );

  it.each([...NEVER_LEFT_OUT])('never loses a record of %s to a wrong detail', (table) => {
    for (const { column, wrong } of everyColumn) {
      if (column === 'id' || !columnsOf(table).some(({ name }) => name === column)) {
        continue;
      }

      const { backup } = read(withWrong(table, { [column]: wrong }));
      expect({ column, kept: backup.tables[table]?.length }).toEqual({ column, kept: 1 });
    }
  });
});

describe('what a person is told', () => {
  const told = (tables: Tables, version?: number): Damage | null => read(tables, version).damage;

  it('counts a workout once, not once per set', () => {
    expect(told(withWrong('workout_log_sets', { weight: -5 }))).toEqual({
      lost: { workouts: 1 },
      repaired: 0,
    });
  });

  it('names a meal, a diary entry and a measurement, and calls the rest other records', () => {
    expect(
      told({
        ...withWrong('meal_foods', { amount: -1 }),
        nutrition_logs: [{ ...healthyTables().nutrition_logs[0], logged_calories: -300 }],
        user_metrics: [{ ...healthyTables().user_metrics[0], value: -80 }],
        notes: [{ ...healthyTables().notes[0], body: 5 }],
      })?.lost
    ).toMatchObject({ meals: 1, diary: 1, measurements: 1, other: expect.any(Number) });
  });

  it('names a part that no longer says what it belonged to', () => {
    expect(told(withWrong('workout_log_sets', { log_exercise_id: 7 }))).toEqual({
      lost: { other: 1 },
      repaired: 0,
    });
  });

  it.each([
    ['user_metrics', 'value', 'measurements'],
    ['nutrition_logs', 'logged_calories', 'diary'],
  ])('never turns an unreadable %s.%s into a zero', (table, column, kind) => {
    expect(told(withWrong(table, { [column]: 'a lot' }))?.lost).toMatchObject({ [kind]: 1 });
    expect(told(withWrong(table, { [column]: '80.5' }))).toBeNull();
  });

  it('counts records that lost a detail', () => {
    expect(told(withWrong('foods', { brand: 5, calories: -5 }))).toEqual({ lost: {}, repaired: 1 });
  });

  it('says nothing about records that were already deleted', () => {
    const deleted = { weight: -5, deleted_at: Date.UTC(2026, 0, 3) };

    expect(told(withWrong('workout_log_sets', deleted))).toBeNull();
    expect(told(withWrong('workout_log_sets', { weight: -5, _status: 'deleted' }))).toBeNull();
  });

  it('says nothing about a column an older version of the app did not have yet', () => {
    const tables = healthyTables();
    const { exhaustion_level, ...older } = tables.workout_logs[0];
    const backup = { ...tables, workout_logs: [older] };

    expect(told(backup, schema.version - 1)).toBeNull();
    expect(told(backup)).toEqual({ lost: {}, repaired: 1 });
    expect(read(backup).backup.tables.workout_logs[0]).toMatchObject({ exhaustion_level: 0 });
  });
});

it('keeps the newest of two copies of one record, which would stop a restore half way', () => {
  const [note] = healthyTables().notes;
  const copy = (updated_at: number, body: string) => ({ ...note, updated_at, body });
  const { backup, damage } = read({ notes: [copy(2, 'new'), copy(1, 'old')] });

  expect(backup.tables.notes).toEqual([expect.objectContaining({ body: 'new' })]);
  expect(damage).toBeNull();
});
