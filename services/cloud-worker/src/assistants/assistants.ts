import type { CloudAssistant } from '../../../../utils/cloud/apiContract';
import { ApiError } from '../http';

const DAY_MS = 86_400_000;
const CONNECTED_WHILE_USED_WITHIN_DAYS = 14;
const FORGET_AFTER_DAYS = 90;

export const ASSISTANT_SCOPES = ['food', 'body', 'workouts'] as const;
export type AssistantScope = (typeof ASSISTANT_SCOPES)[number];

export interface AssistantRow {
  id: string;
  account_id: string;
  name: string;
  scopes: string;
  last_used_day: string;
  connected_at: number;
}

export const chosenScopes = (names: readonly string[]): AssistantScope[] =>
  ASSISTANT_SCOPES.filter((scope) => names.includes(scope));

export class Assistants {
  constructor(
    private readonly db: D1Database,
    private readonly now: () => number
  ) {}

  async connect(
    accountId: string,
    name: string,
    scopes: readonly AssistantScope[]
  ): Promise<string> {
    const id = await this.db
      .prepare(
        `INSERT INTO assistants (id, account_id, name, scopes, last_used_day, connected_at)
         SELECT ?1, ?2, ?3, ?4, ?5, ?6 WHERE EXISTS (SELECT 1 FROM accounts WHERE id = ?2)
         ON CONFLICT (account_id, name) DO UPDATE SET
           scopes = excluded.scopes,
           last_used_day = excluded.last_used_day,
           connected_at = excluded.connected_at
         RETURNING id`
      )
      .bind(crypto.randomUUID(), accountId, name, scopes.join(' '), this.dayBefore(0), this.now())
      .first<string>('id');

    if (id === null) {
      throw new ApiError('not_found');
    }

    return id;
  }

  find(accountId: string, id: string): Promise<AssistantRow | null> {
    return this.db
      .prepare('SELECT * FROM assistants WHERE id = ?1 AND account_id = ?2')
      .bind(id, accountId)
      .first<AssistantRow>();
  }

  async list(accountId: string): Promise<CloudAssistant[]> {
    const { results } = await this.db
      .prepare(
        'SELECT id, name, connected_at, scopes FROM assistants WHERE account_id = ?1 ORDER BY connected_at'
      )
      .bind(accountId)
      .all<Omit<AssistantRow, 'account_id' | 'last_used_day'>>();

    return results.map(({ scopes, ...assistant }) => ({
      ...assistant,
      scopes: scopes.split(' '),
    }));
  }

  async areInUse(accountId: string): Promise<boolean> {
    const found = await this.db
      .prepare('SELECT 1 AS found FROM assistants WHERE account_id = ?1 AND last_used_day >= ?2')
      .bind(accountId, this.dayBefore(CONNECTED_WHILE_USED_WITHIN_DAYS))
      .first('found');

    return found !== null;
  }

  async noteUsed({ id, last_used_day: lastUsedDay }: AssistantRow): Promise<void> {
    const today = this.dayBefore(0);

    if (lastUsedDay !== today) {
      await this.db
        .prepare('UPDATE assistants SET last_used_day = ?2 WHERE id = ?1')
        .bind(id, today)
        .run();
    }
  }

  async disconnect(accountId: string, id: string): Promise<void> {
    await this.db
      .prepare('DELETE FROM assistants WHERE id = ?1 AND account_id = ?2')
      .bind(id, accountId)
      .run();
  }

  async forgetUnused(): Promise<void> {
    await this.db
      .prepare('DELETE FROM assistants WHERE last_used_day < ?1')
      .bind(this.dayBefore(FORGET_AFTER_DAYS))
      .run();
  }

  private dayBefore(days: number): string {
    return new Date(this.now() - days * DAY_MS).toISOString().slice(0, 10);
  }
}
