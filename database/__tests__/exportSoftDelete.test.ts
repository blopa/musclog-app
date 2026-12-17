import {
  dumpDatabaseWithQueryRunner,
  excludeSoftDeletedRows,
  selectAllRowsSql,
} from '../exportDbCore';

describe('backup deleted row exclusion', () => {
  it('filters soft deletes while retaining tables without a deleted_at field', () => {
    expect(
      excludeSoftDeletedRows([
        { id: 'live', deleted_at: null },
        { id: 'deleted', deleted_at: 123 },
        { id: 'no-column' },
      ])
    ).toEqual([{ id: 'live', deleted_at: null }, { id: 'no-column' }]);
  });

  it('filters soft deletes after querying without assuming every table has deleted_at', async () => {
    expect(selectAllRowsSql('exercises', false)).toBe(
      `SELECT * FROM "exercises" WHERE _status != 'deleted';`
    );
    const queryRunner = jest.fn(async (sql: string) => {
      if (sql.includes('sqlite_master')) return [{ name: 'exercises' }];
      return [{ id: 'existing-table-without-delete-column' }];
    });

    const dump = JSON.parse(
      await dumpDatabaseWithQueryRunner(queryRunner, undefined, { includeDeletedRecords: false })
    );

    expect(dump.exercises).toEqual([{ id: 'existing-table-without-delete-column' }]);
  });
});
