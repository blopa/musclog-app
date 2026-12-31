import { DatabaseSync } from 'node:sqlite';

import { markSyncedSql, markUnsyncedSql, putRowSql } from '@/database/quietWrites';

jest.mock('@/database/database-instance', () => ({}));

const TABLE = 'things';

let sqlite: DatabaseSync;

const run = ([sql, values]: ReturnType<typeof markSyncedSql>) => {
  sqlite.prepare(sql).run(...values);
};

const insert = (id: string, status: string, updatedAt: number | null = 10) =>
  run(putRowSql(TABLE, { id, updated_at: updatedAt, _status: status, _changed: 'name' }));

const rows = () =>
  sqlite
    .prepare(`SELECT * FROM "${TABLE}" ORDER BY id`)
    .all()
    .map((row) => ({ ...row }));

const statuses = () => Object.fromEntries(rows().map(({ id, _status }) => [id, _status]));

beforeEach(() => {
  sqlite = new DatabaseSync(':memory:');
  sqlite.exec(
    `CREATE TABLE "${TABLE}" (id TEXT PRIMARY KEY, updated_at INTEGER, _status TEXT, _changed TEXT)`
  );
});

afterEach(() => sqlite.close());

describe('markSyncedSql', () => {
  it('marks a row whose time still matches', () => {
    insert('a', 'created');

    run(markSyncedSql(TABLE, { id: 'a', updated_at: 10 }));

    expect(rows()).toEqual([{ id: 'a', updated_at: 10, _status: 'synced', _changed: '' }]);
  });

  it('leaves a row that changed since it was read', () => {
    insert('a', 'updated', 11);

    run(markSyncedSql(TABLE, { id: 'a', updated_at: 10 }));

    expect(statuses()).toEqual({ a: 'updated' });
  });

  it('marks a row without a time, read as 0, so it is not looked at forever', () => {
    insert('a', 'created', null);

    run(markSyncedSql(TABLE, { id: 'a', updated_at: 0 }));

    expect(statuses()).toEqual({ a: 'synced' });
  });

  it('never marks a deleted row', () => {
    insert('a', 'deleted');

    run(markSyncedSql(TABLE, { id: 'a', updated_at: 10 }));

    expect(statuses()).toEqual({ a: 'deleted' });
  });
});

describe('a row set aside', () => {
  it('is no longer waiting to be sent, and can be told from a sent one until it is', () => {
    insert('a', 'created');

    run(markSyncedSql(TABLE, { id: 'a', updated_at: 10 }, 'setAside'));
    expect(rows()).toEqual([{ id: 'a', updated_at: 10, _status: 'synced', _changed: 'setAside' }]);

    markUnsyncedSql(TABLE, ['a']).forEach(run);
    expect(rows()).toEqual([{ id: 'a', updated_at: 10, _status: 'created', _changed: '' }]);
  });
});

describe('markUnsyncedSql', () => {
  beforeEach(() => {
    insert('a', 'synced');
    insert('b', 'synced');
    insert('c', 'updated');
    insert('d', 'deleted');
  });

  it('marks every synced row and no other', () => {
    markUnsyncedSql(TABLE).forEach(run);

    expect(statuses()).toEqual({ a: 'created', b: 'created', c: 'updated', d: 'deleted' });
  });

  it('marks only the given synced rows', () => {
    markUnsyncedSql(TABLE, ['b', 'c', 'd']).forEach(run);

    expect(statuses()).toEqual({ a: 'synced', b: 'created', c: 'updated', d: 'deleted' });
  });
});

describe('putRowSql', () => {
  it('inserts a row and then replaces it', () => {
    insert('a', 'created');
    insert('a', 'synced', 20);

    expect(rows()).toEqual([{ id: 'a', updated_at: 20, _status: 'synced', _changed: 'name' }]);
  });
});
