CREATE TABLE accounts (
  id TEXT PRIMARY KEY,
  iron_lineage TEXT NOT NULL UNIQUE,
  entitled_until INTEGER NOT NULL,
  entitlement_checked_at INTEGER NOT NULL,
  lapsed_at INTEGER,
  time_zone TEXT NOT NULL DEFAULT 'UTC',
  usage_day TEXT NOT NULL DEFAULT '',
  rows_written INTEGER NOT NULL DEFAULT 0,
  stored_bytes INTEGER NOT NULL DEFAULT 0,
  access_changed_at INTEGER NOT NULL DEFAULT 0,
  access_changed_by TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
) WITHOUT ROWID;

CREATE TABLE identities (
  provider TEXT NOT NULL,
  subject_hash TEXT NOT NULL,
  account_id TEXT NOT NULL,
  revocation_token BLOB,
  removable INTEGER NOT NULL CHECK (removable IN (0, 1)),
  created_at INTEGER NOT NULL,
  PRIMARY KEY (provider, subject_hash)
) WITHOUT ROWID;

CREATE UNIQUE INDEX identities_by_account ON identities (account_id, provider);

CREATE TABLE phones (
  id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  label TEXT NOT NULL,
  consent_version INTEGER NOT NULL,
  writes_health INTEGER NOT NULL DEFAULT 0 CHECK (writes_health IN (0, 1)),
  last_seen_day TEXT NOT NULL,
  created_at INTEGER NOT NULL
) WITHOUT ROWID;

CREATE INDEX phones_by_account ON phones (account_id);

CREATE TABLE assistants (
  id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL,
  name TEXT NOT NULL,
  scopes TEXT NOT NULL,
  last_used_day TEXT NOT NULL,
  connected_at INTEGER NOT NULL
) WITHOUT ROWID;

CREATE UNIQUE INDEX assistants_by_name ON assistants (account_id, name);

CREATE TABLE tickets (
  id_hash TEXT PRIMARY KEY,
  purpose TEXT NOT NULL,
  payload TEXT NOT NULL,
  expires_at INTEGER NOT NULL
) WITHOUT ROWID;

CREATE TABLE documents (
  account_id TEXT NOT NULL,
  kind TEXT NOT NULL,
  doc_key TEXT NOT NULL,
  seq INTEGER NOT NULL,
  version INTEGER NOT NULL,
  day TEXT NOT NULL DEFAULT '',
  body BLOB NOT NULL,
  PRIMARY KEY (account_id, kind, doc_key)
) WITHOUT ROWID;

CREATE UNIQUE INDEX documents_by_seq ON documents (account_id, seq);
