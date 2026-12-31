import { RETENTION_DAYS } from '../../../utils/cloud/apiContract';
import { revokeQuietly } from './assistants/revokeQuietly';
import type { Ctx } from './context';
import { DocumentCipher } from './documentCipher';
import { hmacBase64Url } from './encoding';
import type { IronEntitlement } from './env';
import { ApiError } from './http';
import type { VerifiedIdentity } from './identity/provider';

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;
const RECHECK_AFTER_MS = DAY_MS;
const RECHECK_LAPSED_AFTER_MS = 10 * 60_000;
const UNREACHABLE_GRACE_MS = 2 * DAY_MS;

const REVOCATION_TOKEN = { kind: 'identity', key: 'revocation-token' };

export interface AccountRow {
  id: string;
  iron_lineage: string;
  entitled_until: number;
  entitlement_checked_at: number;
  lapsed_at: number | null;
  time_zone: string;
  usage_day: string;
  rows_written: number;
  stored_bytes: number;
  created_at: number;
}

export interface IronProof {
  lineageKey: string;
  validUntil: number;
}

export interface SignedInAs {
  provider: string;
  identity: VerifiedIdentity;
}

export class Accounts {
  private readonly db: D1Database;

  constructor(private readonly ctx: Ctx) {
    this.db = ctx.env.DB;
  }

  find(id: string): Promise<AccountRow | null> {
    return this.db.prepare('SELECT * FROM accounts WHERE id = ?1').bind(id).first<AccountRow>();
  }

  async findBySignIn({ provider, identity }: SignedInAs): Promise<AccountRow | null> {
    return this.db
      .prepare(
        `SELECT accounts.* FROM identities JOIN accounts ON accounts.id = identities.account_id
         WHERE identities.provider = ?1 AND identities.subject_hash = ?2`
      )
      .bind(provider, await this.subjectHash(provider, identity.subject))
      .first<AccountRow>();
  }

  async signInMethods(accountId: string): Promise<string[]> {
    const { results } = await this.db
      .prepare('SELECT provider FROM identities WHERE account_id = ?1 ORDER BY created_at')
      .bind(accountId)
      .all<{ provider: string }>();

    return results.map(({ provider }) => provider);
  }

  async hasRoom(): Promise<boolean> {
    const taken = await this.db.prepare('SELECT COUNT(*) AS taken FROM accounts').first('taken');
    return Number(taken) < Number(this.ctx.env.MAX_ACCOUNTS);
  }

  async hasRoomFor(lineageKey: string): Promise<boolean> {
    const { taken, known } = (await this.db
      .prepare(
        `SELECT (SELECT COUNT(*) FROM accounts) AS taken,
                EXISTS (SELECT 1 FROM accounts WHERE iron_lineage = ?1) AS known`
      )
      .bind(lineageKey)
      .first<{ taken: number; known: number }>())!;

    return known === 1 || taken < Number(this.ctx.env.MAX_ACCOUNTS);
  }

  async openWith(signedIn: SignedInAs, iron: IronProof): Promise<AccountRow> {
    const existing = await this.findBySignIn(signedIn);
    const holder = await this.db
      .prepare('SELECT id FROM accounts WHERE iron_lineage = ?1')
      .bind(iron.lineageKey)
      .first<string>('id');

    if (holder !== null && holder !== existing?.id) {
      const [provider] = await this.signInMethods(holder);
      throw new ApiError('account_exists', { provider });
    }

    const id = existing?.id ?? (await this.create(iron));
    await this.renew(id, iron);
    await this.rememberSignIn(id, signedIn);

    return (await this.find(id))!;
  }

  async addSignIn(accountId: string, signedIn: SignedInAs): Promise<void> {
    const owner = await this.findBySignIn(signedIn);

    if (owner && owner.id !== accountId) {
      throw new ApiError('account_exists', { provider: signedIn.provider });
    }

    if (!owner && (await this.signInMethods(accountId)).includes(signedIn.provider)) {
      throw new ApiError('sign_in_method_exists', { provider: signedIn.provider });
    }

    await this.rememberSignIn(accountId, signedIn);
  }

  async requireEntitled(account: AccountRow): Promise<void> {
    const now = this.ctx.deps.now();
    const checkedAgo = now - account.entitlement_checked_at;
    const isLapsed = account.lapsed_at !== null;

    if (isLapsed && checkedAgo < RECHECK_LAPSED_AFTER_MS) {
      throw new ApiError('subscription_required');
    }

    if (!isLapsed && checkedAgo < RECHECK_AFTER_MS && now < account.entitled_until) {
      return;
    }

    const status = await this.checkWithIron(account);

    if (status === 'lapsed') {
      throw new ApiError('subscription_required');
    }

    if (
      status === 'unavailable' &&
      (isLapsed || now > account.entitled_until + UNREACHABLE_GRACE_MS)
    ) {
      throw new ApiError('entitlement_unavailable');
    }
  }

  async checkWithIron(account: AccountRow): Promise<IronEntitlement['status']> {
    const answer = await this.ctx.deps.iron.checkLineage(account.iron_lineage);

    if (answer.status === 'active') {
      await this.renew(account.id, answer);
    }

    if (answer.status === 'lapsed') {
      await this.db
        .prepare(
          `UPDATE accounts SET lapsed_at = COALESCE(lapsed_at, ?2), entitlement_checked_at = ?2
           WHERE id = ?1`
        )
        .bind(account.id, this.ctx.deps.now())
        .run();
    }

    return answer.status;
  }

  async useTimeZone(account: AccountRow, timeZone: string): Promise<void> {
    if (account.time_zone !== timeZone) {
      await this.db
        .prepare('UPDATE accounts SET time_zone = ?2 WHERE id = ?1')
        .bind(account.id, timeZone)
        .run();
    }
  }

  async delete(accountId: string): Promise<void> {
    const { results } = await this.db
      .prepare('SELECT provider, revocation_token FROM identities WHERE account_id = ?1')
      .bind(accountId)
      .all<{ provider: string; revocation_token: number[] | null }>();
    const cipher = this.cipherFor(accountId);

    for (const { provider, revocation_token: sealed } of results) {
      const revoke = this.ctx.deps.providers.find(({ id }) => id === provider)?.revoke;

      if (sealed && revoke) {
        try {
          const { token } = await cipher.open<{ token: string }>(
            REVOCATION_TOKEN,
            new Uint8Array(sealed)
          );
          await revoke(token);
        } catch {
          this.ctx.deps.log({
            route: 'account/delete',
            status: 502,
            code: 'sign_in_not_revoked',
            severity: 'error',
          });
        }
      }
    }

    await revokeQuietly(this.ctx, accountId);
    await this.db.batch(
      ['documents', 'phones', 'assistants', 'identities']
        .map((table) => `DELETE FROM ${table} WHERE account_id = ?1`)
        .concat('DELETE FROM accounts WHERE id = ?1')
        .map((sql) => this.db.prepare(sql).bind(accountId))
    );
  }

  async endingSubscriptions(limit: number): Promise<AccountRow[]> {
    const { results } = await this.db
      .prepare(
        'SELECT * FROM accounts WHERE lapsed_at IS NULL AND entitled_until < ?1 ORDER BY entitlement_checked_at LIMIT ?2'
      )
      .bind(this.ctx.deps.now(), limit)
      .all<AccountRow>();

    return results;
  }

  async pastRetention(limit: number): Promise<AccountRow[]> {
    const { results } = await this.db
      .prepare('SELECT * FROM accounts WHERE lapsed_at < ?1 ORDER BY lapsed_at LIMIT ?2')
      .bind(this.ctx.deps.now() - RETENTION_DAYS * DAY_MS, limit)
      .all<AccountRow>();

    return results;
  }

  private async create(iron: IronProof): Promise<string> {
    if (!(await this.hasRoomFor(iron.lineageKey))) {
      throw new ApiError('cloud_full');
    }

    const id = crypto.randomUUID();
    const now = this.ctx.deps.now();
    await this.db
      .prepare(
        `INSERT INTO accounts (id, iron_lineage, entitled_until, entitlement_checked_at, created_at)
         VALUES (?1, ?2, ?3, ?4, ?4)`
      )
      .bind(id, iron.lineageKey, iron.validUntil, now)
      .run();

    return id;
  }

  private async renew(id: string, { lineageKey, validUntil }: IronProof): Promise<void> {
    await this.db
      .prepare(
        `UPDATE accounts SET iron_lineage = ?2, entitled_until = ?3, entitlement_checked_at = ?4,
         lapsed_at = NULL WHERE id = ?1`
      )
      .bind(id, lineageKey, validUntil, this.ctx.deps.now())
      .run();
  }

  private async rememberSignIn(
    accountId: string,
    { provider, identity }: SignedInAs
  ): Promise<void> {
    const token = identity.revocationToken
      ? await this.cipherFor(accountId).seal(REVOCATION_TOKEN, { token: identity.revocationToken })
      : null;
    await this.db
      .prepare(
        `INSERT INTO identities (provider, subject_hash, account_id, revocation_token, created_at)
         SELECT ?1, ?2, ?3, ?4, ?5 WHERE EXISTS (SELECT 1 FROM accounts WHERE id = ?3)
         ON CONFLICT (provider, subject_hash)
         DO UPDATE SET revocation_token = COALESCE(excluded.revocation_token, revocation_token)`
      )
      .bind(
        provider,
        await this.subjectHash(provider, identity.subject),
        accountId,
        token,
        this.ctx.deps.now()
      )
      .run();
  }

  private subjectHash(provider: string, subject: string): Promise<string> {
    return hmacBase64Url(this.ctx.env.IDENTITY_HMAC_KEY, `${provider}\n${subject}`);
  }

  private cipherFor(accountId: string): DocumentCipher {
    return new DocumentCipher(this.ctx.env.DOCUMENT_KEY_SECRET, accountId);
  }
}
