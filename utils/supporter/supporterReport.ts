// Pure description of what a supporter purchase failure reports to Sentry. Tags carry only the
// stage, the failure kind and a store error code: never an id, a product, a price or message text.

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

/** Faults worth knowing about. The rest are answers the person sees and can act on. */
const REPORTED: ReadonlySet<SupporterFailure> = new Set(['device_key', 'failed', 'not_available']);

export function supporterFailureReport(
  stage: SupporterStage,
  failure: SupporterFailure,
  storeErrorCode?: string
): SupporterFailureReport | null {
  if (!REPORTED.has(failure)) {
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
