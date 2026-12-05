export type SupporterStage = 'offer' | 'purchase' | 'restore' | 'check';

export type SupporterFailure =
  | 'cancelled'
  | 'pending'
  | 'network'
  | 'not_allowed'
  | 'not_available'
  | 'nothing_found'
  | 'device_key'
  | 'busy'
  | 'failed';

export type SupporterFailureReport = {
  message: string;
  level: 'error' | 'warning';
  tags: Record<string, string>;
  fingerprint: string[];
};

const REPORTED: ReadonlySet<SupporterFailure> = new Set(['device_key', 'failed', 'not_available']);

/**
 * STORE_PROBLEM_ERROR (2), PRODUCT_NOT_AVAILABLE_FOR_PURCHASE_ERROR (5: the store will not sell to
 * this account) and UNKNOWN_BACKEND_ERROR (16): the store failed or refused, not Musclog.
 */
const STORE_CODES_NOT_REPORTED: ReadonlySet<string> = new Set(['2', '5', '16']);

export function supporterFailureReport(
  stage: SupporterStage,
  failure: SupporterFailure,
  storeErrorCode?: string
): SupporterFailureReport | null {
  if (
    !REPORTED.has(failure) ||
    (storeErrorCode !== undefined && STORE_CODES_NOT_REPORTED.has(storeErrorCode))
  ) {
    return null;
  }

  const tags: Record<string, string> = { supporter_stage: stage, supporter_failure: failure };

  if (storeErrorCode) {
    tags.store_error_code = storeErrorCode;
  }

  return {
    message: `supporter-${stage}-${failure}`,
    level: failure === 'not_available' ? 'warning' : 'error',
    tags,
    fingerprint: ['supporter', stage, failure],
  };
}
