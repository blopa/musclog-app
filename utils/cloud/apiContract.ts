import type { z } from 'zod';

import type * as schemas from './apiSchemas';
import type { DocumentRows } from './documentRows';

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
  'no_account',
  'consent_outdated',
  'busy',
  'not_found',
  'method_not_allowed',
  'unavailable',
] as const;
export type CloudErrorCode = (typeof CLOUD_ERROR_CODES)[number];

export const MAX_PHONES = 3;
export const RETENTION_DAYS = 30;
export const CLOUD_CONSENT_VERSION = 1;
export const CONNECT_WINDOW_MINUTES = 10;
export const MAX_APP_ADDRESS_LENGTH = 200;
export const MAX_PUSHED_DOCUMENTS = 8;
export const MAX_PUSHED_ROWS = 600;
export const MAX_SYNC_BODY_BYTES = 512 * 1024;

export const LINK_REDIRECT = 'https://musclog.app/cloud-link';

export type StartLinkRequest = z.infer<typeof schemas.startLinkRequest>;
export type StartLinkResponse = z.infer<typeof schemas.startLinkResponse>;
export type FinishLinkRequest = z.infer<typeof schemas.finishLinkRequest>;
export type FinishLinkResponse = z.infer<typeof schemas.finishLinkResponse>;
export type FinishSignInMethodRequest = z.infer<typeof schemas.finishSignInMethodRequest>;
export type FinishSignInMethodResponse = z.infer<typeof schemas.finishSignInMethodResponse>;
export type ConnectWindowRequest = z.infer<typeof schemas.connectWindowRequest>;

export type CloudStatus = z.infer<typeof schemas.cloudStatus>;
export type CloudAccount = z.infer<typeof schemas.cloudAccount>;
export type CloudSignInMethod = CloudAccount['sign_in_methods'][number];
export type CloudPhone = CloudAccount['phones'][number];
export type CloudAssistant = CloudAccount['assistants'][number];

export type SyncEnvelope = z.infer<typeof schemas.syncRequest>;
export type SyncResponse = z.infer<typeof schemas.syncResponse>;
export type PushOutcome = SyncResponse['push'];
export type ReceivedDocument = SyncResponse['documents'][number];
export type RefusedRows = SyncResponse['refused'][number];

export interface PushedDocument {
  kind: string;
  key: string;
  rows: DocumentRows;
}

export interface SyncRequest extends SyncEnvelope {
  documents: PushedDocument[];
}

export type CloudErrorBody = z.infer<typeof schemas.errorResponse>;
