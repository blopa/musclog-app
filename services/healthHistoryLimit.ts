export interface HealthHistoryLimit {
  limited: boolean;
  earliestMs: number | null;
}

/**
 * Whether the person gave Musclog only a recent window of their health history. Only Apple Health
 * can report this (see the `.ios` file); Health Connect has no matching call, so nothing is claimed.
 */
export async function getHealthHistoryLimit(): Promise<HealthHistoryLimit> {
  return { limited: false, earliestMs: null };
}
