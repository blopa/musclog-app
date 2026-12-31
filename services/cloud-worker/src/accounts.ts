import { RETENTION_DAYS } from '../../../utils/cloud/apiContract';
import { revokeQuietly } from './assistants/revokeQuietly';
import type { Ctx } from './context';
import { DocumentCipher } from './documentCipher';
import { hmacBase64Url } from './encoding';
import type { IronEntitlement } from './env';
import { ApiError } from './http';
import type { VerifiedIdentity } from './identity/provider';
import type { CloudSignInMethod } from '../../../utils/cloud/apiContract';

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;
const KEEP_NEWEST_TOKEN = `ON CONFLICT (provider, subject_hash)
  DO UPDATE SET revocation_token = COALESCE(excluded.revocation_token, revocation_token)`;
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
  access_changed_at: number;
  access_changed_by: string;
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

  async signInMethods(accountId: string): Promise<CloudSignInMethod[]> {
    const { results } = await this.db
      .prepare(
        'SELECT provider, removable FROM identities WHERE account_id = ?1 ORDER BY removable, created_at, provider'
      )
      .bind(accountId)
      .all<{ provider: string; removable: number }>();

    return results.map(({ provider, removable }) => ({ id: provider, removable: removable === 1 }));
  }

  private async hasSignInFrom(accountId: string, provider: string): Promise<boolean> {
    return (await this.signInMethods(accountId)).some(({ id }) => id === provider);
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
      const [method] = await this.signInMethods(holder);
      throw new ApiError('account_exists', { provider: method?.id });
    }

    const id = existing?.id ?? crypto.randomUUID();

    if (!existing && !(await this.hasRoomFor(iron.lineageKey))) {
      throw new ApiError('cloud_full');
    }

    await this.db.batch([
      existing ? this.renewal(id, iron) : this.creation(id, iron),
      await this.signInStatement(id, signedIn, { isFirst: !existing }),
    ]);

    return (await this.find(id))!;
  }

  async addSignIn(accountId: string, signedIn: SignedInAs): Promise<void> {
    const owner = await this.findBySignIn(signedIn);

    if (owner && owner.id !== accountId) {
      throw new ApiError('account_exists', { provider: signedIn.provider });
    }

    if (!owner && (await this.hasSignInFrom(accountId, signedIn.provider))) {
      throw new ApiError('sign_in_method_exists', { provider: signedIn.provider });
    }

    await (await this.signInStatement(accountId, signedIn, { isFirst: false })).run();
  }

  async removeSignIn(accountId: string, provider: string): Promise<void> {
    const removed = await this.db
      .prepare(
        `DELETE FROM identities WHERE account_id = ?1 AND provider = ?2 AND removable = 1
         RETURNING revocation_token`
      )
      .bind(accountId, provider)
      .first<{ revocation_token: number[] | null }>();

    if (!removed) {
      throw new ApiError('not_found');
    }

    await this.revokeSignIn(accountId, provider, removed.revocation_token);
  }

  async noteAccess(accountId: string, byPhoneId: string): Promise<void> {
    await this.db
      .prepare('UPDATE accounts SET access_changed_at = ?2, access_changed_by = ?3 WHERE id = ?1')
      .bind(accountId, this.ctx.deps.now(), byPhoneId)
      .run();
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
      await this.renewal(account.id, answer).run();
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
    for (const { provider, revocation_token: sealed } of results) {
      await this.revokeSignIn(accountId, provider, sealed);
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

  private async revokeSignIn(
    accountId: string,
    provider: string,
    sealed: number[] | null
  ): Promise<void> {
    const revoke = this.ctx.deps.providers.find(({ id }) => id === provider)?.revoke;

    if (!sealed || !revoke) {
      return;
    }

    try {
      const { token } = await this.cipherFor(accountId).open<{ token: string }>(
        REVOCATION_TOKEN,
        new Uint8Array(sealed)
      );
      await revoke(token);
    } catch {
      this.ctx.deps.log({
        route: 'account/revoke-sign-in',
        status: 502,
        code: 'sign_in_not_revoked',
        severity: 'error',
      });
    }
  }

  private creation(id: string, { lineageKey, validUntil }: IronProof): D1PreparedStatement {
    return this.db
      .prepare(
        `INSERT INTO accounts (id, iron_lineage, entitled_until, entitlement_checked_at, created_at)
         VALUES (?1, ?2, ?3, ?4, ?4)`
      )
      .bind(id, lineageKey, validUntil, this.ctx.deps.now());
  }

  private renewal(id: string, { lineageKey, validUntil }: IronProof): D1PreparedStatement {
    return this.db
      .prepare(
        `UPDATE accounts SET iron_lineage = ?2, entitled_until = ?3, entitlement_checked_at = ?4,
         lapsed_at = NULL WHERE id = ?1`
      )
      .bind(id, lineageKey, validUntil, this.ctx.deps.now());
  }

  private async signInStatement(
    accountId: string,
    { provider, identity }: SignedInAs,
    { isFirst }: { isFirst: boolean }
  ): Promise<D1PreparedStatement> {
    const token = identity.revocationToken
      ? await this.cipherFor(accountId).seal(REVOCATION_TOKEN, { token: identity.revocationToken })
      : null;

    return this.db
      .prepare(
        `INSERT INTO identities (provider, subject_hash, account_id, revocation_token, removable, created_at)
         SELECT ?1, ?2, ?3, ?4, ?5, ?6 WHERE EXISTS (SELECT 1 FROM accounts WHERE id = ?3)
         ${isFirst ? '' : KEEP_NEWEST_TOKEN}`
      )
      .bind(
        provider,
        await this.subjectHash(provider, identity.subject),
        accountId,
        token,
        isFirst ? 0 : 1,
        this.ctx.deps.now()
      );
  }

  private subjectHash(provider: string, subject: string): Promise<string> {
    return hmacBase64Url(this.ctx.env.IDENTITY_HMAC_KEY, `${provider}\n${subject}`);
  }

  private cipherFor(accountId: string): DocumentCipher {
    return new DocumentCipher(this.ctx.env.DOCUMENT_KEY_SECRET, accountId);
  }
}
