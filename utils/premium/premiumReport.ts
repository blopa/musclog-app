import type { PremiumActionFailure } from './premiumState';

export type PremiumStage =
  'purchase' | 'restore' | 'enroll' | 'session' | 'usage' | 'config' | 'price';

export type PremiumFlow = 'purchase' | 'restore' | 'enroll';

export type PremiumReportDetail = {
  status?: number;
  storeErrorCode?: string;
  flow?: PremiumFlow;
  unanswered?: boolean;
};

export type PremiumFailureReport = {
  message: string;
  level: 'error' | 'warning';
  tags: Record<string, string>;
  fingerprint: string[];
};

const NOT_REPORTED: ReadonlySet<PremiumActionFailure> = new Set([
  'purchase_cancelled',
  'network',
  'not_enrolled',
]);

/**
 * RevenueCat's STORE_PROBLEM_ERROR (Google Billing SERVICE_UNAVAILABLE, SERVICE_DISCONNECTED,
 * SERVICE_TIMEOUT or ERROR): the store app failed, as on Play's pre-launch report emulators.
 */
const STORE_PROBLEM = '2';

/**
 * RevenueCat's PURCHASE_NOT_ALLOWED_ERROR: this device or account cannot buy at all (Google Play
 * billing unavailable, as on an emulator with no account, or purchases restricted). Nothing in
 * Musclog can fix it, whatever stage hit it.
 */
const STORE_PURCHASE_NOT_ALLOWED = '3';

/**
 * RevenueCat's PRODUCT_NOT_AVAILABLE_FOR_PURCHASE_ERROR (Google Billing ITEM_UNAVAILABLE): the
 * store will not sell to this account, as for Play's pre-launch report robots.
 */
const STORE_PRODUCT_NOT_AVAILABLE = '5';

/** RevenueCat's UNKNOWN_BACKEND_ERROR: RevenueCat's own servers failed, not Musclog. */
const STORE_BACKEND_ERROR = '16';

const STORE_CODES_NOT_REPORTED: ReadonlySet<string> = new Set([
  STORE_PROBLEM,
  STORE_PURCHASE_NOT_ALLOWED,
  STORE_PRODUCT_NOT_AVAILABLE,
  STORE_BACKEND_ERROR,
]);

/**
 * What a proxy or gateway answers when it could not reach (or wait for) the Worker. Without the
 * Worker's error body this is the connection failing, like `network`. A bare 500 stays reported:
 * it is what the edge shows when the Worker itself cannot run.
 */
const GATEWAY_STATUSES: ReadonlySet<number> = new Set([502, 503, 504]);

const WARNING_FAILURES: ReadonlySet<PremiumActionFailure> = new Set([
  'stale_nonce',
  'unknown_device',
  'unauthorized',
  'unavailable',
]);

export function premiumFailureReport(
  stage: PremiumStage,
  failure: PremiumActionFailure,
  detail: PremiumReportDetail = {}
): PremiumFailureReport | null {
  if (
    NOT_REPORTED.has(failure) ||
    (detail.storeErrorCode !== undefined && STORE_CODES_NOT_REPORTED.has(detail.storeErrorCode))
  ) {
    return null;
  }

  if (stage === 'enroll' && failure === 'subscription_required' && detail.flow === 'restore') {
    return null;
  }

  if (
    failure === 'unavailable' &&
    detail.unanswered === true &&
    detail.status !== undefined &&
    GATEWAY_STATUSES.has(detail.status)
  ) {
    return null;
  }

  const tags: Record<string, string> = { premium_stage: stage, premium_failure: failure };

  if (typeof detail.status === 'number') {
    tags.http_status = String(detail.status);
  }

  if (detail.storeErrorCode) {
    tags.store_error_code = detail.storeErrorCode;
  }

  if (detail.flow) {
    tags.premium_flow = detail.flow;
  }

  return {
    message: `premium-${stage}-${failure}`,
    level: WARNING_FAILURES.has(failure) ? 'warning' : 'error',
    tags,
    fingerprint: ['premium', stage, failure],
  };
}
