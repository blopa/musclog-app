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

/** Google Play's STORE_PROBLEM_ERROR and RevenueCat's UNKNOWN_BACKEND_ERROR: the store failed, not Musclog. */
const STORE_CODES_NOT_REPORTED: ReadonlySet<string> = new Set(['2', '16']);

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
