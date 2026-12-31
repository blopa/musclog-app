import { type CloudPhone, MAX_PHONES } from '../../../utils/cloud/apiContract';
import type { AccountRow } from './accounts';
import { randomToken, sha256Base64Url } from './encoding';
import { ApiError } from './http';

export interface PhoneRow {
  id: string;
  account_id: string;
  label: string;
  writes_health: 0 | 1;
  last_seen_day: string;
}

interface NewPhone {
  label: string;
  consentVersion: number;
  replaceId?: string;
}

const utcDay = (instant: number) => new Date(instant).toISOString().slice(0, 10);

export class Phones {
  constructor(
    private readonly db: D1Database,
    private readonly now: () => number
  ) {}

  async authenticate(token: string): Promise<{ phone: PhoneRow; account: AccountRow }> {
    const phone = await this.db
      .prepare(
        'SELECT id, account_id, label, writes_health, last_seen_day FROM phones WHERE token_hash = ?1'
      )
      .bind(await sha256Base64Url(token))
      .first<PhoneRow>();
    const account =
      phone &&
      (await this.db
        .prepare('SELECT * FROM accounts WHERE id = ?1')
        .bind(phone.account_id)
        .first<AccountRow>());

    if (!phone || !account) {
      throw new ApiError('unauthorized');
    }

    return { phone, account };
  }

  async list(accountId: string, thisPhoneId?: string): Promise<CloudPhone[]> {
    const { results } = await this.db
      .prepare(
        `SELECT id, account_id, label, writes_health, last_seen_day FROM phones
         WHERE account_id = ?1 ORDER BY created_at, id`
      )
      .bind(accountId)
      .all<PhoneRow>();

    return results.map((phone) => ({
      id: phone.id,
      label: phone.label,
      last_seen_day: phone.last_seen_day,
      is_this_phone: phone.id === thisPhoneId,
      writes_health: phone.writes_health === 1,
    }));
  }

  async requireRoom(accountId: string, replaceId?: string): Promise<CloudPhone[]> {
    const linked = await this.list(accountId);
    const staying = linked.filter(({ id }) => id !== replaceId);

    if (staying.length >= MAX_PHONES) {
      throw new ApiError('device_limit', { phones: linked });
    }

    return staying;
  }

  async link(
    accountId: string,
    { label, consentVersion, replaceId }: NewPhone
  ): Promise<{ id: string; token: string }> {
    const staying = await this.requireRoom(accountId, replaceId);
    const id = crypto.randomUUID();
    const token = randomToken();
    const now = this.now();
    const add = this.db
      .prepare(
        `INSERT INTO phones (id, account_id, token_hash, label, writes_health, last_seen_day, created_at, consent_version)
         SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8 WHERE EXISTS (SELECT 1 FROM accounts WHERE id = ?2)`
      )
      .bind(
        id,
        accountId,
        await sha256Base64Url(token),
        label,
        staying.some((phone) => phone.writes_health) ? 0 : 1,
        utcDay(now),
        now,
        consentVersion
      );

    if (replaceId) {
      await this.db.batch([this.removal(accountId, replaceId), add]);
    } else {
      await add.run();
    }

    return { id, token };
  }

  async unlink(accountId: string, phoneId: string): Promise<void> {
    await this.db.batch([
      this.removal(accountId, phoneId),
      this.db
        .prepare(
          `UPDATE phones SET writes_health = 1
           WHERE id = (SELECT id FROM phones WHERE account_id = ?1 ORDER BY last_seen_day DESC, id LIMIT 1)
             AND NOT EXISTS (SELECT 1 FROM phones WHERE account_id = ?1 AND writes_health = 1)`
        )
        .bind(accountId),
    ]);
  }

  async noteSeen(phone: PhoneRow): Promise<void> {
    const today = utcDay(this.now());

    if (phone.last_seen_day !== today) {
      await this.db
        .prepare('UPDATE phones SET last_seen_day = ?2 WHERE id = ?1')
        .bind(phone.id, today)
        .run();
    }
  }

  private removal(accountId: string, phoneId: string): D1PreparedStatement {
    return this.db
      .prepare('DELETE FROM phones WHERE account_id = ?1 AND id = ?2')
      .bind(accountId, phoneId);
  }
}
