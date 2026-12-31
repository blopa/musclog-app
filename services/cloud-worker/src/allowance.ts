import type { AccountRow } from './accounts';
import type { Ctx } from './context';
import {
  DocumentStore,
  type Revision,
  ROWS_PER_SAVE,
  type SaveCost,
  type SavedDocuments,
} from './documentStore';

const ACCOUNT_ROWS_PER_DAY = 2_500;
const ACCOUNT_BYTES = 20_000_000;
const ASSISTANT_RESERVE = 5_000;
const TOTAL_CACHE_MS = 60_000;

const totals = new WeakMap<D1Database, { day: string; rows: number; readAt: number }>();

const utcDay = (instant: number) => new Date(instant).toISOString().slice(0, 10);

export class Allowance {
  private readonly today: string;

  constructor(
    private readonly ctx: Ctx,
    private readonly account: AccountRow
  ) {
    this.today = utcDay(ctx.deps.now());
  }

  get isFull(): boolean {
    return this.account.stored_bytes >= ACCOUNT_BYTES;
  }

  async documentsLeft(): Promise<number> {
    const forAccount = ACCOUNT_ROWS_PER_DAY - this.writtenToday();
    const forEveryone = Number(this.ctx.env.MAX_ROWS_PER_DAY) - (await this.everyoneToday());

    return Math.max(0, Math.floor(Math.min(forAccount, forEveryone) / ROWS_PER_SAVE));
  }

  async assistantMayWrite(): Promise<boolean> {
    const limit = Number(this.ctx.env.MAX_ROWS_PER_DAY) + ASSISTANT_RESERVE;
    return !this.isFull && (await this.everyoneToday()) < limit;
  }

  async spend({ rows, bytes }: SaveCost): Promise<void> {
    if (rows === 0) {
      return;
    }

    const { env } = this.ctx;
    const cached = totals.get(env.DB);

    if (cached) {
      cached.rows += rows + 1;
    }

    await env.DB.prepare(
      `UPDATE accounts
       SET rows_written = ?3 + CASE usage_day WHEN ?2 THEN rows_written ELSE 0 END,
           usage_day = ?2, stored_bytes = MAX(0, stored_bytes + ?4)
       WHERE id = ?1`
    )
      .bind(this.account.id, this.today, rows + 1, bytes)
      .run();
  }

  private writtenToday(): number {
    return this.account.usage_day === this.today ? this.account.rows_written : 0;
  }

  private async everyoneToday(): Promise<number> {
    const { env, deps } = this.ctx;
    const now = deps.now();
    const cached = totals.get(env.DB);

    if (cached && cached.day === this.today && now - cached.readAt < TOTAL_CACHE_MS) {
      return cached.rows;
    }

    const rows =
      (await env.DB.prepare(
        'SELECT COALESCE(SUM(rows_written), 0) AS rows FROM accounts WHERE usage_day = ?1'
      )
        .bind(this.today)
        .first<number>('rows')) ?? 0;
    totals.set(env.DB, { day: this.today, rows, readAt: now });

    return rows;
  }
}

export class MeteredDocuments extends DocumentStore {
  constructor(
    { env }: Ctx,
    account: AccountRow,
    private readonly allowance: Allowance
  ) {
    super(env.DB, env.DOCUMENT_KEY_SECRET, account.id);
  }

  override async save(revisions: Revision[]): Promise<SavedDocuments> {
    return this.charge(await super.save(revisions));
  }

  override async saveTogether(revisions: Revision[]): Promise<SavedDocuments> {
    return this.charge(await super.saveTogether(revisions));
  }

  private async charge(saved: SavedDocuments): Promise<SavedDocuments> {
    await this.allowance.spend(saved.cost);

    return saved;
  }
}
