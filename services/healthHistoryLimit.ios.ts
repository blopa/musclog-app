import { getEarliestAuthorizedSampleDates } from '@kingstinct/react-native-healthkit';

import type { HealthHistoryLimit } from './healthHistoryLimit';

export type { HealthHistoryLimit };

const PROBE_TYPES = [
  'HKQuantityTypeIdentifierBodyMass',
  'HKQuantityTypeIdentifierStepCount',
] as const;

/**
 * Apple reports a type here only when the person limited how far back an app may read it, so an
 * empty answer (and every older iOS version) means "no limit that we know of".
 */
export async function getHealthHistoryLimit(): Promise<HealthHistoryLimit> {
  try {
    const dates = await getEarliestAuthorizedSampleDates(PROBE_TYPES);
    const times = Object.values(dates)
      .map((date) => date.getTime())
      .filter((time) => Number.isFinite(time));

    if (times.length === 0) {
      return { limited: false, earliestMs: null };
    }

    return { limited: true, earliestMs: Math.min(...times) };
  } catch {
    return { limited: false, earliestMs: null };
  }
}
