import { readBackup } from '@/database/backupFile';
import { schema } from '@/database/schema';
import { goodRow } from '@/utils/rows/__tests__/wholeDatabase';
import { columnsOf, TABLE_NAMES } from '@/utils/rows/columns';

const minimalDump = () => ({ _exportVersion: schema.version });

function read(contents: Record<string, unknown>) {
  const reading = readBackup({ ...minimalDump(), ...contents });

  if ('problems' in reading) {
    throw new Error(reading.problems.join());
  }

  return reading;
}

const problemsOf = (parsed: unknown): string[] => {
  const reading = readBackup(parsed);
  return 'problems' in reading ? reading.problems : [];
};

const requiredBooleanColumn = TABLE_NAMES.flatMap((table) =>
  columnsOf(table)
    .filter(({ type, isOptional }) => type === 'boolean' && !isOptional)
    .map(({ name }) => ({ table, column: name }))
).at(0);

describe('readBackup — the shape of the file', () => {
  it('knows every table in the WatermelonDB schema', () => {
    const tables = Object.keys(jest.requireActual('@/database/schema').schema.tables);

    expect([...TABLE_NAMES].sort()).toEqual(tables.sort());

    for (const table of tables) {
      expect(problemsOf({ ...minimalDump(), [table]: 'not a list' })).toEqual([
        expect.stringContaining(`${table}:`),
      ]);
    }
  });

  it('makes every table optional, so a partial export is still read', () => {
    const { backup, damage } = read({});

    expect(backup.tables).toEqual({});
    expect(damage).toBeNull();
  });

  it('accepts an empty table list', () => {
    expect(read({ notes: [] }).damage).toBeNull();
  });
});

describe('readBackup — metadata', () => {
  it('requires an export version', () => {
    expect(problemsOf({})).toEqual([expect.stringContaining('_exportVersion:')]);
  });

  it.each([1.5, 0, 101])('refuses the export version %s', (version) => {
    expect(problemsOf({ _exportVersion: version })).not.toEqual([]);
  });

  it.each(['android', 'ios', 'web'])('accepts the export platform %s', (platform) => {
    expect(read({ _exportPlatform: platform }).backup._exportPlatform).toBe(platform);
  });

  it('refuses an unknown export platform', () => {
    expect(problemsOf({ ...minimalDump(), _exportPlatform: 'symbian' })).not.toEqual([]);
  });

  it('treats the platform as optional, since older dumps predate the field', () => {
    expect(read({}).backup._exportPlatform).toBeUndefined();
  });

  it('accepts the AsyncStorage sidecar as a string map with nullable values', () => {
    const sidecar = { someKey: 'value', clearedKey: null };

    expect(read({ _async_storage_: sidecar }).backup._async_storage_).toEqual(sidecar);
  });

  it('refuses a non-string AsyncStorage value and names its path', () => {
    expect(problemsOf({ ...minimalDump(), _async_storage_: { someKey: 42 } })).toEqual([
      expect.stringContaining('_async_storage_.someKey:'),
    ]);
  });
});

describe('readBackup — rows', () => {
  it('leaves out a row without a usable id, and says so', () => {
    const { id: _id, ...withoutId } = goodRow('notes');

    for (const row of [goodRow('notes', { id: '' }), withoutId]) {
      const { backup, damage } = read({ notes: [row] });

      expect(backup.tables.notes).toBeUndefined();
      expect(damage).toEqual({ lost: { other: 1 }, repaired: 0 });
    }
  });

  it('accepts a user with no birthday (date_of_birth null)', () => {
    const { backup, damage } = read({ users: [goodRow('users', { date_of_birth: null })] });

    expect(backup.tables.users).toHaveLength(1);
    expect(damage).toBeNull();
  });

  it('passes unknown columns through instead of dropping them', () => {
    const { backup } = read({ notes: [goodRow('notes', { a_future_column: 'keep me' })] });

    expect(backup.tables.notes[0].a_future_column).toBe('keep me');
  });
});

describe('readBackup — SQLite booleans', () => {
  const readBoolean = (stored: unknown) => {
    const { table, column } = requiredBooleanColumn!;
    const { backup, damage } = read({ [table]: [goodRow(table, { [column]: stored })] });

    return { value: backup.tables[table]?.[0][column], isDamaged: damage !== null };
  };

  it('has at least one required boolean column to exercise', () => {
    expect(requiredBooleanColumn).toBeDefined();
  });

  it('coerces the 0/1 integers native SQLite stores into real booleans', () => {
    expect(readBoolean(1)).toEqual({ value: true, isDamaged: false });
    expect(readBoolean(0)).toEqual({ value: false, isDamaged: false });
  });

  it('leaves an already-boolean value alone', () => {
    expect(readBoolean(true)).toEqual({ value: true, isDamaged: false });
    expect(readBoolean(false)).toEqual({ value: false, isDamaged: false });
  });

  it.each([7, 'true'])('does not take %p for a boolean', (stored) => {
    const { value, isDamaged } = readBoolean(stored);

    expect(isDamaged).toBe(true);
    expect(value).not.toBe(stored);
  });
});

describe('readBackup — numeric columns that may be encrypted', () => {
  it.each(['encrypted-blob', 1234.5])('keeps a saved-for-later amount of %p', (amount) => {
    const row = goodRow('saved_for_later_items', { logged_calories: amount });
    const { backup, damage } = read({ saved_for_later_items: [row] });

    expect(backup.tables.saved_for_later_items[0].logged_calories).toBe(amount);
    expect(damage).toBeNull();
  });

  it.each([
    ['user_metrics', 'value'],
    ['nutrition_logs', 'logged_calories'],
    ['nutrition_logs', 'logged_protein'],
  ])('accepts %s.%s as a written or plain number', (table, column) => {
    for (const amount of ['1234.5', 1234.5]) {
      const { backup, damage } = read({ [table]: [goodRow(table, { [column]: amount })] });

      expect(backup.tables[table][0][column]).toBe(amount);
      expect(damage).toBeNull();
    }
  });

  it('does not keep a shape that is neither string nor number', () => {
    const row = goodRow('user_metrics', { value: { nope: true } });

    expect(read({ user_metrics: [row] }).damage).not.toBeNull();
  });
});

describe('readBackup — failure reporting', () => {
  it('reports the dotted path of every failing field', () => {
    const problems = problemsOf({ _exportVersion: 'nope', notes: {} });

    expect(problems.some((problem) => problem.startsWith('_exportVersion:'))).toBe(true);
    expect(problems.some((problem) => problem.startsWith('notes:'))).toBe(true);
  });

  it('refuses a non-object dump instead of throwing', () => {
    for (const bad of [null, undefined, 'a string', 42, []]) {
      expect(() => readBackup(bad)).not.toThrow();
      expect(readBackup(bad)).toHaveProperty('problems');
    }
  });

  it('returns the metadata on success', () => {
    const { backup } = read({ _exportPlatform: 'android' });

    expect(backup._exportVersion).toBe(schema.version);
    expect(backup._exportPlatform).toBe('android');
  });
});
