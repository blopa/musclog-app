import { setHostedSignal } from './premium/hostedSignal';
import type { PremiumActionFailure } from './premium/premiumState';
import {
  numericSeconds,
  parseWorkerError,
  type WorkerError,
  type WorkerErrorCode,
} from './premium/workerError';

export type HostedErrorKind =
  | 'budget' // the period's allowance is used up (402 budget_exhausted)
  | 'dailyLimit' // this subscription's own daily cap is reached (402 daily_limit)
  | 'subscription' // no active subscription behind this device (403)
  | 'consentRequired' // the active gateway requires updated consent (403)
  | 'removed' // 401 unknown_device: the app never re-enrolls on its own
  | 'unavailable' // 5xx, Cloudflare 1027, hosted_disabled, an expired session token
  | 'dailyFull' // 503 daily_full: Premium is at capacity today
  | 'busy' // 409 in_progress and 429
  | 'alreadyProcessed'; // 409 already_processed: the person must resend

type HostedSignal = Parameters<typeof setHostedSignal>[0];

interface HostedKindSpec {
  message: string;
  signal: HostedSignal | null;
  i18nKey: string;
  retryable: boolean;
}

export const HOSTED_KINDS: Record<HostedErrorKind, HostedKindSpec> = {
  budget: {
    message: 'Musclog Iron: the monthly allowance is used up',
    signal: 'exhausted',
    i18nKey: 'errors.hostedBudget',
    retryable: false,
  },
  dailyLimit: {
    message: 'Musclog Iron: the daily limit is reached',
    signal: null,
    i18nKey: 'errors.hostedDailyLimit',
    retryable: false,
  },
  subscription: {
    message: 'Musclog Iron: no active subscription on this device',
    signal: null,
    i18nKey: 'errors.hostedSubscription',
    retryable: false,
  },
  consentRequired: {
    message: 'Musclog Iron requires updated consent',
    signal: null,
    i18nKey: 'errors.hostedConsentRequired',
    retryable: false,
  },
  removed: {
    message: 'Musclog Iron: this device was removed from the subscription',
    signal: 'removed',
    i18nKey: 'errors.hostedRemoved',
    retryable: false,
  },
  unavailable: {
    message: 'Musclog Iron is temporarily unavailable',
    signal: 'unavailable',
    i18nKey: 'errors.hostedUnavailable',
    retryable: false,
  },
  dailyFull: {
    message: 'Musclog Iron: at capacity today',
    signal: 'daily_full',
    i18nKey: 'errors.hostedDailyFull',
    retryable: false,
  },
  busy: {
    message: 'Musclog Iron is busy, try again shortly',
    signal: null,
    i18nKey: 'errors.hostedBusy',
    retryable: true,
  },
  alreadyProcessed: {
    message: 'Musclog Iron already answered this request; please send it again',
    signal: null,
    i18nKey: 'errors.hostedAlreadyProcessed',
    retryable: false,
  },
};

export class HostedAiError extends Error {
  readonly hostedKind: HostedErrorKind;
  readonly retryable: boolean;
  readonly resetsAt?: string;
  readonly retryAfterSeconds?: number;

  constructor(
    kind: HostedErrorKind,
    options: { retryable?: boolean; resetsAt?: string; retryAfterSeconds?: number } = {}
  ) {
    super(HOSTED_KINDS[kind].message);
    this.name = 'HostedAiError';
    this.hostedKind = kind;
    this.retryable = options.retryable ?? HOSTED_KINDS[kind].retryable;
    this.resetsAt = options.resetsAt;
    this.retryAfterSeconds = options.retryAfterSeconds;
  }
}

export function hostedErrorKindOf(error: unknown): HostedErrorKind | null {
  return error instanceof HostedAiError ? error.hostedKind : null;
}

export function isRetryableHostedError(error: unknown): boolean {
  return error instanceof HostedAiError && error.retryable;
}

export function hostedGrantError(failure: PremiumActionFailure): HostedAiError {
  if (failure === 'unknown_device') {
    return new HostedAiError('removed');
  }

  return new HostedAiError(
    failure === 'not_enrolled' || failure === 'subscription_required'
      ? 'subscription'
      : 'unavailable'
  );
}

const RETRYABLE_STATUSES = new Set([502, 503, 504]);

/** What an OpenAI SDK failure exposes: `status`, the parsed body on `error`, and `headers`. */
type SdkFailure = {
  status?: unknown;
  message?: unknown;
  error?: unknown;
  headers?: { get?: (name: string) => string | null | undefined };
};

/**
 * Reads the Worker's body from an SDK failure (`parseWorkerError` reads the envelope). The SDK keeps
 * the body on `error.error`. `retry_after` falls back to the `retry-after` header.
 */
export function readWorkerBody(failure: SdkFailure): WorkerError {
  const parsed = parseWorkerError(failure.error);
  const headerValue =
    typeof failure.headers?.get === 'function' ? failure.headers.get('retry-after') : undefined;

  return {
    ...parsed,
    retryAfterSeconds: parsed.retryAfterSeconds ?? numericSeconds(headerValue),
  };
}

const is = (code: string, expected: WorkerErrorCode): boolean => code === expected;

export function toHostedAiError(error: unknown): HostedAiError | null {
  if (error instanceof HostedAiError) {
    return error;
  }

  const failure = error as SdkFailure | null;
  if (typeof failure !== 'object' || failure === null || typeof failure.status !== 'number') {
    return null;
  }

  const { status } = failure;
  const { code, resetsAt, retryAfterSeconds } = readWorkerBody(failure);

  if (/error code: ?1027/i.test(String(failure.message ?? '')) || code === '1027') {
    return new HostedAiError('unavailable');
  }

  if (is(code, 'daily_full')) {
    return new HostedAiError('dailyFull');
  }

  if (is(code, 'consent_required')) {
    return new HostedAiError('consentRequired');
  }

  switch (status) {
    case 402:
      return new HostedAiError(is(code, 'daily_limit') ? 'dailyLimit' : 'budget', { resetsAt });
    case 403:
      return new HostedAiError('subscription');
    case 401:
      return new HostedAiError(is(code, 'unknown_device') ? 'removed' : 'unavailable');
    case 409:
      if (is(code, 'in_progress')) {
        return new HostedAiError('busy', { retryAfterSeconds });
      }

      return is(code, 'already_processed') ? new HostedAiError('alreadyProcessed') : null;
    case 429:
      return new HostedAiError('busy', { retryAfterSeconds });
    default:
      return status >= 500
        ? new HostedAiError('unavailable', {
            retryable: !is(code, 'hosted_disabled') && RETRYABLE_STATUSES.has(status),
          })
        : null;
  }
}

export function noteHostedError(error: HostedAiError): void {
  setHostedSignal(HOSTED_KINDS[error.hostedKind].signal);
}
