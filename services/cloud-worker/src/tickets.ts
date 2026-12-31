import { randomToken, sha256Base64Url } from './encoding';

export class Tickets<Payloads extends object> {
  constructor(
    private readonly db: D1Database,
    private readonly now: () => number
  ) {}

  async issue<P extends keyof Payloads & string>(
    purpose: P,
    payload: Payloads[P],
    lifetimeMs: number
  ): Promise<string> {
    const id = randomToken();
    await this.db
      .prepare(
        'INSERT INTO tickets (id_hash, purpose, payload, expires_at) VALUES (?1, ?2, ?3, ?4)'
      )
      .bind(await sha256Base64Url(id), purpose, JSON.stringify(payload), this.now() + lifetimeMs)
      .run();

    return id;
  }

  async peek<P extends keyof Payloads & string>(
    purpose: P,
    id: string
  ): Promise<Payloads[P] | null> {
    const payload = await this.db
      .prepare(
        'SELECT payload FROM tickets WHERE id_hash = ?1 AND purpose = ?2 AND expires_at > ?3'
      )
      .bind(await sha256Base64Url(id), purpose, this.now())
      .first<string>('payload');

    return payload === null ? null : (JSON.parse(payload) as Payloads[P]);
  }

  async take<P extends keyof Payloads & string>(
    purpose: P,
    id: string
  ): Promise<Payloads[P] | null> {
    const payload = await this.db
      .prepare(
        'DELETE FROM tickets WHERE id_hash = ?1 AND purpose = ?2 AND expires_at > ?3 RETURNING payload'
      )
      .bind(await sha256Base64Url(id), purpose, this.now())
      .first<string>('payload');

    return payload === null ? null : (JSON.parse(payload) as Payloads[P]);
  }

  async clearExpired(): Promise<void> {
    await this.db.prepare('DELETE FROM tickets WHERE expires_at <= ?1').bind(this.now()).run();
  }
}
