export type IronEntitlement =
  | { status: 'active'; lineageKey: string; validUntil: number }
  | { status: 'lapsed' }
  | { status: 'unavailable' };

export interface IronEntitlements {
  verifySession(token: string): Promise<IronEntitlement>;
  checkLineage(lineageKey: string): Promise<IronEntitlement>;
}

export interface Env {
  DB: D1Database;
  OAUTH_KV: KVNamespace;
  IRON?: IronEntitlements;
  RATE_LIMITER?: { limit(options: { key: string }): Promise<{ success: boolean }> };
  WORKER_ENV: 'production' | 'staging' | 'local' | 'test';
  PUBLIC_ORIGIN: string;
  MAX_ACCOUNTS: string;
  MAX_ROWS_PER_DAY: string;
  SYNC_EPOCH: string;
  DOCUMENT_KEY_SECRET: string;
  IDENTITY_HMAC_KEY: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  APPLE_SERVICES_ID?: string;
  APPLE_TEAM_ID?: string;
  APPLE_KEY_ID?: string;
  APPLE_PRIVATE_KEY?: string;
  REVIEW_ACCESS_CODE?: string;
}
