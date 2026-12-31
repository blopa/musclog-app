import { readdirSync, readFileSync } from 'fs';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { join } from 'path';

const MIGRATIONS = join(__dirname, '../../cloud-worker/migrations');

type Row = Record<string, unknown>;

const inputOf = (value: unknown): SQLInputValue =>
  value instanceof ArrayBuffer ? new Uint8Array(value) : (value as SQLInputValue);
const outputOf = (value: unknown): unknown =>
  value instanceof Uint8Array ? Array.from(value) : value;

class Statement {
  constructor(
    private readonly database: DatabaseSync,
    private readonly sql: string,
    private readonly values: unknown[] = []
  ) {}

  bind(...values: unknown[]): Statement {
    return new Statement(this.database, this.sql, values);
  }

  execute(): { results: Row[]; success: true; meta: { changes: number } } {
    const statement = this.database.prepare(this.sql);
    const values = this.values.map(inputOf);
    const rows = /\?\d/.test(this.sql)
      ? statement.all(Object.fromEntries(values.map((value, index) => [`?${index + 1}`, value])))
      : statement.all(...values);
    const { changes } = this.database.prepare('SELECT changes() AS changes').get() as {
      changes: number;
    };
    const results = rows.map((row) =>
      Object.fromEntries(Object.entries(row as Row).map(([name, value]) => [name, outputOf(value)]))
    );

    return { results, success: true, meta: { changes } };
  }

  all = async () => this.execute();
  run = async () => this.execute();

  async first(column?: string): Promise<unknown> {
    const [row] = this.execute().results;
    return row === undefined ? null : column === undefined ? row : (row[column] ?? null);
  }
}

export interface SqliteD1 {
  prepare: (sql: string) => Statement;
  batch: (statements: Statement[]) => Promise<unknown[]>;
  rows: (sql: string) => Row[];
}

export function sqliteD1(): SqliteD1 {
  const database = new DatabaseSync(':memory:');

  for (const file of readdirSync(MIGRATIONS).sort()) {
    database.exec(readFileSync(join(MIGRATIONS, file), 'utf8'));
  }

  return {
    prepare: (sql) => new Statement(database, sql),
    batch: async (statements) => {
      database.exec('BEGIN');

      try {
        const results = statements.map((statement) => statement.execute());
        database.exec('COMMIT');
        return results;
      } catch (error) {
        database.exec('ROLLBACK');
        throw error;
      }
    },
    rows: (sql) => new Statement(database, sql).execute().results,
  };
}
