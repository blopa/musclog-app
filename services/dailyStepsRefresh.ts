import { syncDailySteps } from '@/services/healthConnectFitness';
import { localDayHalfOpenRange } from '@/utils/calendarDate';

export const STEPS_REFRESH_INTERVAL_MS = 15 * 60 * 1000;

let lastSyncedAtMs = 0;
let inFlight: null | Promise<void> = null;

export function refreshDailyStepsIfStale(now: number = Date.now()): Promise<void> {
  if (inFlight) {
    return inFlight;
  }

  if (lastSyncedAtMs !== 0 && now - lastSyncedAtMs < STEPS_REFRESH_INTERVAL_MS) {
    return Promise.resolve();
  }

  const { start, nextStart } = localDayHalfOpenRange(new Date(now));

  inFlight = syncDailySteps({ startTime: start, endTime: nextStart })
    .then(() => {
      lastSyncedAtMs = now;
    })
    .catch(() => undefined)
    .finally(() => {
      inFlight = null;
    });

  return inFlight;
}
