/* eslint-disable no-relative-import-paths/no-relative-import-paths -- the Cloud Worker bundles a copy of this file and cannot resolve the `@/` alias. */
import { z } from 'zod';

import { isRecord } from '../isRecord';
import { isColumnName, MAX_COLUMNS } from '../rows/rowSchema';
import {
  CLOUD_ERROR_CODES,
  MAX_APP_ADDRESS_LENGTH,
  MAX_PUSHED_DOCUMENTS,
  MAX_PUSHED_ROWS,
} from './apiContract';
import { isDocumentKey } from './documentKeys';

const MAX_LABEL_LENGTH = 60;
const MAX_TABLES = 64;

const token = z.string().regex(/^[A-Za-z0-9_-]{43}$/);
const uuid = z.string().regex(/^[0-9a-f-]{36}$/);
const language = z.string().regex(/^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})*$/);
const count = z.int().min(0);

function isTimeZone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone });
    return true;
  } catch {
    return false;
  }
}

export const startLinkRequest = z.object({
  code_challenge: token,
  phone_label: z
    .string()
    .trim()
    .min(1)
    .transform((label) => label.slice(0, MAX_LABEL_LENGTH)),
  consent_version: count,
  language,
});

export const finishLinkRequest = z.object({
  code: token,
  code_verifier: token,
  replace_phone_id: uuid.optional(),
});

export const startSignInMethodRequest = z.object({ language });
export const finishSignInMethodRequest = z.object({ code: token });
export const consentRequest = z.object({ consent_version: count });
export const connectWindowRequest = z.object({
  app_address: z.string().max(MAX_APP_ADDRESS_LENGTH).optional(),
});

const columnName = z.string().refine(isColumnName);

// Zod drops a "__proto__" key without a word, so it is refused before Zod reads the record.
const namesAPrototype = (tables: unknown): boolean =>
  isRecord(tables) && Object.hasOwn(tables, '__proto__');

const byTable = <Value extends z.ZodType>(value: Value) =>
  z
    .unknown()
    .refine((tables) => !namesAPrototype(tables))
    .pipe(z.record(columnName, value))
    .refine((tables) => Object.keys(tables).length <= MAX_TABLES);

const address = {
  kind: z.string().regex(/^[a-z][a-z_]{0,31}$/),
  key: z.string().refine(isDocumentKey),
};

const uncheckedRows = byTable(z.array(z.unknown()));

const pushedDocuments = z
  .array(z.object({ ...address, rows: uncheckedRows }))
  .max(MAX_PUSHED_DOCUMENTS)
  .refine(
    (documents) =>
      new Set(documents.map(({ kind, key }) => `${kind}/${key}`)).size === documents.length
  )
  .refine(
    (documents) =>
      documents.flatMap(({ rows }) => Object.values(rows)).flat().length <= MAX_PUSHED_ROWS
  );

export const syncRequest = z.object({
  since: count,
  time_zone: z.string().refine(isTimeZone),
  known_columns: byTable(z.array(columnName).max(MAX_COLUMNS)),
  documents: pushedDocuments,
});

export const syncResponse = z.object({
  seq: count,
  more: z.boolean(),
  documents: z.array(z.object({ ...address, seq: count, rows: uncheckedRows })),
  push: z.enum(['stored', 'paused', 'full']),
  too_large: z.array(z.object(address)),
  refused: z.array(z.object({ ...address, rows: byTable(z.array(z.string())) })).default([]),
  documents_left_today: count,
  assistant_connected: z.boolean(),
  writes_health: z.boolean(),
  epoch: z.string(),
  access_changed_at: z.number(),
});

export const cloudStatus = z.object({
  accepting: z.boolean(),
  providers: z.array(z.object({ id: z.string(), label: z.string() })),
});

const cloudPhone = z.object({
  id: z.string(),
  label: z.string(),
  last_seen_day: z.string(),
  is_this_phone: z.boolean(),
  writes_health: z.boolean(),
});

export const cloudAccount = z.object({
  sign_in_methods: z.array(z.object({ id: z.string(), removable: z.boolean() })),
  phones: z.array(cloudPhone),
  assistants: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      connected_at: z.number(),
      scopes: z.array(z.string()),
    })
  ),
  subscription: z.enum(['active', 'lapsed']),
  deleted_on: z.number().nullable(),
});

export const startLinkResponse = z.object({ url: z.string() });
export const finishLinkResponse = z.object({ device_token: z.string(), account: cloudAccount });
export const finishSignInMethodResponse = z.object({ added: z.string() });
export const deletedResponse = z.object({ deleted: z.literal(true) });
export const agreedResponse = z.object({ agreed: z.literal(true) });
export const openedResponse = z.object({ opened: z.literal(true) });

export const errorResponse = z.object({
  error: z.object({
    code: z.enum(CLOUD_ERROR_CODES),
    retry_after: z.number().optional(),
    phones: z.array(cloudPhone).optional(),
    provider: z.string().optional(),
    consent_version: z.number().optional(),
  }),
});
