import type { DocumentRows, KnownColumns } from './documentRows';

export const CLOUD_ERROR_CODES = [
  'invalid_request',
  'body_too_large',
  'unauthorized',
  'subscription_required',
  'entitlement_unavailable',
  'account_exists',
  'sign_in_method_exists',
  'wrong_sign_in',
  'cloud_full',
  'device_limit',
  'link_expired',
  'busy',
  'not_found',
  'method_not_allowed',
  'unavailable',
] as const;
export type CloudErrorCode = (typeof CLOUD_ERROR_CODES)[number];

export const MAX_PHONES = 3;
export const RETENTION_DAYS = 30;
export const CLOUD_CONSENT_VERSION = 1;
export const MAX_PUSHED_DOCUMENTS = 8;
export const MAX_PUSHED_ROWS = 600;
export const MAX_SYNC_BODY_BYTES = 512 * 1024;

export const LINK_REDIRECT = 'https://musclog.app/cloud-link';

export interface CloudStatus {
  accepting: boolean;
  providers: { id: string; label: string }[];
}

export interface StartLinkRequest {
  code_challenge: string;
  phone_label: string;
  consent_version: number;
  language: string;
}

export interface StartLinkResponse {
  url: string;
}

export interface FinishLinkRequest {
  code: string;
  code_verifier: string;
  replace_phone_id?: string;
}

export interface FinishSignInMethodRequest {
  code: string;
}

export interface FinishSignInMethodResponse {
  added: string;
}

export interface CloudSignInMethod {
  id: string;
  removable: boolean;
}

export interface CloudPhone {
  id: string;
  label: string;
  last_seen_day: string;
  is_this_phone: boolean;
  writes_health: boolean;
}

export interface CloudAssistant {
  id: string;
  name: string;
  connected_at: number;
  scopes: string[];
}

export interface CloudAccount {
  sign_in_methods: CloudSignInMethod[];
  phones: CloudPhone[];
  assistants: CloudAssistant[];
  subscription: 'active' | 'lapsed';
  deleted_on: number | null;
}

export interface FinishLinkResponse {
  device_token: string;
  account: CloudAccount;
}

export interface PushedDocument {
  kind: string;
  key: string;
  rows: DocumentRows;
}

export interface PulledDocument extends PushedDocument {
  seq: number;
}

export interface SyncRequest {
  since: number;
  time_zone: string;
  known_columns: KnownColumns;
  documents: PushedDocument[];
}

export type PushOutcome = 'stored' | 'paused' | 'full';

export interface SyncResponse {
  seq: number;
  more: boolean;
  documents: PulledDocument[];
  push: PushOutcome;
  too_large: { kind: string; key: string }[];
  documents_left_today: number;
  assistant_connected: boolean;
  writes_health: boolean;
  epoch: string;
  access_changed_at: number;
}

export interface CloudErrorBody {
  error: { code: CloudErrorCode; retry_after?: number; phones?: CloudPhone[]; provider?: string };
}
