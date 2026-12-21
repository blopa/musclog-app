import { PeriodRuleViolation } from './periodRules';

const KEYS = {
  period_date_in_future: 'cycle.errors.future',
  day_log_date_in_future: 'cycle.errors.futureDay',
  period_log_overlaps_existing: 'cycle.errors.overlap',
  period_end_before_start: 'cycle.errors.endBeforeStart',
  period_not_found: 'cycle.errors.notFound',
} as const;

export function periodErrorKey(error: unknown): string {
  return error instanceof PeriodRuleViolation ? KEYS[error.code] : 'errors.somethingWentWrong';
}
