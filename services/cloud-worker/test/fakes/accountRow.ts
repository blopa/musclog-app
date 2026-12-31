import { env } from 'cloudflare:test';

export async function newAccount(): Promise<string> {
  const id = crypto.randomUUID();
  await env.DB.prepare(
    `INSERT INTO accounts (id, iron_lineage, entitled_until, entitlement_checked_at, created_at)
     VALUES (?1, ?1, 0, 0, 0)`
  )
    .bind(id)
    .run();

  return id;
}
