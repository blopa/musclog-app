/**
 * The errors a user can act on, and the one place that decides which raw SDK failure is which.
 *
 * Gemini answers a wrong key with HTTP **400** (`INVALID_ARGUMENT`, reason `API_KEY_INVALID`), not
 * 401, so a status-only check misses it — and a rule of "every 400 is a key problem" would blame the
 * user for a malformed request. Hence the key signal is read from the message and error details,
 * and a bare 400 stays an ordinary error.
 */
import { APIConnectionError as OpenAIConnectionError } from 'openai/core/error';

import type { CoachAIProvider } from './coachAI';
import { formatMediumDate } from './formatMediumDate';
import { HOSTED_KINDS, HostedAiError, hostedErrorKindOf } from './hostedAiError';
import type { Translate } from './translate';

export class AiInvalidKeyError extends Error {
  readonly provider: CoachAIProvider;

  constructor(provider: CoachAIProvider, message = 'The API key was rejected') {
    super(message);
    this.name = 'AiInvalidKeyError';
    this.provider = provider;
  }
}

export class AiTimeoutError extends Error {
  constructor(message = 'The AI request timed out') {
    super(message);
    this.name = 'AiTimeoutError';
  }
}

export class AiCancelledError extends Error {
  constructor(message = 'The AI request was cancelled') {
    super(message);
    this.name = 'AiCancelledError';
  }
}

export type OnDeviceUnavailableReason =
  'notReady' | 'loadFailed' | 'photosNotInstalled' | 'photosUnsupported';

export class OnDeviceUnavailableError extends Error {
  readonly reason: OnDeviceUnavailableReason;

  constructor(reason: OnDeviceUnavailableReason, message = 'The on-device AI is not available') {
    super(message);
    this.name = 'OnDeviceUnavailableError';
    this.reason = reason;
  }
}

const USER_KEY_PROVIDERS: ReadonlySet<CoachAIProvider> = new Set(['gemini', 'openai', 'claude']);

interface SdkErrorShape {
  name?: unknown;
  message?: unknown;
  code?: unknown;
  status?: unknown;
  details?: unknown;
  response?: { status?: unknown };
  error?: { code?: unknown; message?: unknown; status?: unknown; details?: unknown };
}

const asSdkError = (error: unknown): SdkErrorShape =>
  typeof error === 'object' && error !== null ? (error as SdkErrorShape) : {};

function statusOf(error: SdkErrorShape): unknown {
  return error.status ?? error.response?.status ?? error.error?.code;
}

function textOf(error: SdkErrorShape): string {
  const parts: unknown[] = [error.message, error.error?.message, error.error?.status];
  const details = error.details ?? error.error?.details;
  if (details) {
    try {
      parts.push(JSON.stringify(details));
    } catch {}
  }

  return parts
    .filter((part): part is string => typeof part === 'string')
    .join(' ')
    .toLowerCase();
}

const KEY_SIGNALS = ['api_key_invalid', 'api key not valid', 'api key expired', 'invalid api key'];
const PERMISSION_SIGNALS = ['api key', 'api_key', 'permission', 'unauthor', 'forbidden', 'denied'];

export function isInvalidApiKeyError(error: unknown): boolean {
  if (error instanceof AiInvalidKeyError) {
    return true;
  }

  const e = asSdkError(error);
  const status = Number(statusOf(e));
  const code = String(e.error?.code ?? e.code ?? '').toLowerCase();
  const text = textOf(e);

  if (code === 'invalid_api_key') {
    return true;
  }

  if (status === 401) {
    return true;
  }

  if (status === 403) {
    return PERMISSION_SIGNALS.some((signal) => text.includes(signal));
  }

  if (status === 400) {
    return KEY_SIGNALS.some((signal) => text.includes(signal));
  }

  return false;
}

const RPC_STATUS_NAMES: ReadonlySet<string> = new Set([
  'INVALID_ARGUMENT',
  'FAILED_PRECONDITION',
  'OUT_OF_RANGE',
  'UNAUTHENTICATED',
  'PERMISSION_DENIED',
  'NOT_FOUND',
  'ABORTED',
  'ALREADY_EXISTS',
  'RESOURCE_EXHAUSTED',
  'CANCELLED',
  'DATA_LOSS',
  'UNKNOWN',
  'INTERNAL',
  'NOT_IMPLEMENTED',
  'UNAVAILABLE',
  'DEADLINE_EXCEEDED',
]);

const MIN_HTTP_STATUS = 100;
const MAX_HTTP_STATUS = 599;

function rpcStatusNameOf(error: SdkErrorShape): string | undefined {
  let name: unknown = error.error?.status;
  if (
    typeof name !== 'string' &&
    typeof error.message === 'string' &&
    error.message.startsWith('{')
  ) {
    try {
      name = (JSON.parse(error.message) as { error?: { status?: unknown } } | null)?.error?.status;
    } catch {}
  }

  return typeof name === 'string' && RPC_STATUS_NAMES.has(name) ? name : undefined;
}

export function aiErrorTags(error: unknown): Record<string, string> | undefined {
  const e = asSdkError(error);
  const tags: Record<string, string> = {};

  const status = Number(statusOf(e));
  if (Number.isInteger(status) && status >= MIN_HTTP_STATUS && status <= MAX_HTTP_STATUS) {
    tags.ai_http_status = String(status);
  }

  const rpcStatus = rpcStatusNameOf(e);
  if (rpcStatus) {
    tags.ai_api_status = rpcStatus;
  }

  return Object.keys(tags).length > 0 ? tags : undefined;
}

const PROVIDER_OUTAGE_STATUSES: ReadonlySet<number> = new Set([502, 503, 504, 529]);

export function isAiProviderOutage(error: unknown): boolean {
  return PROVIDER_OUTAGE_STATUSES.has(Number(statusOf(asSdkError(error))));
}

export function isAiTimeoutError(error: unknown): boolean {
  if (error instanceof AiTimeoutError) {
    return true;
  }

  const e = asSdkError(error);
  const name = String(e.name ?? '');
  if (name === 'APIConnectionTimeoutError' || name === 'TimeoutError') {
    return true;
  }

  const message = String(e.message ?? '').toLowerCase();
  return message.includes('request timed out') || message.includes('timed out');
}

/**
 * The request never got a response: the device dropped the connection (flaky mobile data, a
 * backgrounded app, `unexpected end of stream` from OkHttp). It is the user's network, not a
 * Musclog bug, and `withLlmRetry` repeats it (the provider SDKs' own retries are off). Covers the
 * OpenAI and Anthropic SDKs' wrapper (and its timeout subclass) plus the raw fetch failures the
 * Gemini SDK lets through: expo/fetch's `fetch failed: …` and RN's `Network request failed`.
 */
export function isAiConnectionError(error: unknown): boolean {
  // Metro pins Anthropic to CommonJS. Match that build so instanceof uses the same class.
  const claude =
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    require('@anthropic-ai/sdk/core/error') as typeof import('@anthropic-ai/sdk/core/error');
  if (error instanceof OpenAIConnectionError || error instanceof claude.APIConnectionError) {
    return true;
  }

  const message = String((error as any)?.message ?? '').toLowerCase();
  return message.startsWith('fetch failed:') || message === 'network request failed';
}

export function toUserFacingAiError(
  error: unknown,
  provider: CoachAIProvider
): AiInvalidKeyError | AiTimeoutError | null {
  if (error instanceof AiInvalidKeyError || error instanceof AiTimeoutError) {
    return error;
  }

  if (USER_KEY_PROVIDERS.has(provider) && isInvalidApiKeyError(error)) {
    return new AiInvalidKeyError(provider);
  }

  if (isAiTimeoutError(error)) {
    return new AiTimeoutError();
  }

  return null;
}

export function rethrowUserFacingAiError(error: unknown): void {
  if (
    error instanceof AiInvalidKeyError ||
    error instanceof AiTimeoutError ||
    error instanceof AiCancelledError ||
    error instanceof OnDeviceUnavailableError ||
    hostedErrorKindOf(error) !== null
  ) {
    throw error;
  }
}

const PROVIDER_LABELS: Record<CoachAIProvider, string> = {
  gemini: 'Gemini',
  openai: 'OpenAI',
  claude: 'Claude',
  local: 'Local',
  gateway: 'Musclog',
  hosted: 'Musclog Iron',
  'on-device': 'On-device',
};

export function describeAiError(error: unknown, t: Translate, locale?: string): string | null {
  if (error instanceof AiInvalidKeyError) {
    return t('errors.aiInvalidApiKey', { provider: PROVIDER_LABELS[error.provider] });
  }

  if (error instanceof AiTimeoutError) {
    return t('errors.aiTimeout');
  }

  if (error instanceof OnDeviceUnavailableError) {
    switch (error.reason) {
      case 'notReady':
        return t('errors.onDeviceNotReady');
      case 'loadFailed':
        return t('errors.onDeviceLoadFailed');
      case 'photosNotInstalled':
        return t('errors.onDevicePhotosNotInstalled');
      case 'photosUnsupported':
        return t('errors.onDevicePhotosUnsupported');
    }
  }

  if (error instanceof HostedAiError) {
    return describeHostedError(error, t, locale);
  }

  return null;
}

function describeHostedError(error: HostedAiError, t: Translate, locale?: string): string {
  if (error.hostedKind === 'budget') {
    const date = formatMediumDate(error.resetsAt, locale ?? 'en');
    return date ? t(HOSTED_KINDS.budget.i18nKey, { date }) : t('errors.hostedBudgetNoDate');
  }

  return t(HOSTED_KINDS[error.hostedKind].i18nKey);
}

export function providerUsesUserKey(provider: CoachAIProvider): boolean {
  return USER_KEY_PROVIDERS.has(provider);
}
