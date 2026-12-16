import { MS_PER_SOLAR_DAY } from '@/utils/calendarDate';
import type { HealthProfile } from '@/utils/healthProfilePrefill';

export const HEALTH_SIMULATION_STORAGE_KEY = 'musclog_health_simulation';

export type HealthSimulation = 'granted' | 'partial' | 'denied' | 'unavailable';

const isSimulation = (value: string | null): value is HealthSimulation =>
  value === 'granted' || value === 'partial' || value === 'denied' || value === 'unavailable';

/** The simulated Health state a developer set in localStorage; null outside dev and screenshot builds. */
export function readHealthSimulation(): HealthSimulation | null {
  const allowed = __DEV__ || process.env.EXPO_PUBLIC_SCREENSHOT_MODE === '1';
  if (!allowed || typeof window === 'undefined') {
    return null;
  }

  try {
    const value = window.localStorage.getItem(HEALTH_SIMULATION_STORAGE_KEY);

    return isSimulation(value) ? value : null;
  } catch {
    return null;
  }
}

const SIMULATED_WEIGHT_AGE_DAYS = 10;
const SIMULATED_HEIGHT_AGE_DAYS = 900;

/** What the simulated Health holds once access was granted (`partial`: a height and nothing else). */
export function simulatedHealthProfile(
  simulation: HealthSimulation,
  nowMs: number = Date.now()
): HealthProfile {
  if (simulation === 'denied' || simulation === 'unavailable') {
    return {};
  }

  const height = {
    cm: 178,
    measuredAtMs: nowMs - SIMULATED_HEIGHT_AGE_DAYS * MS_PER_SOLAR_DAY,
    externalId: 'simulated-height',
  };
  if (simulation === 'partial') {
    return { height };
  }

  return {
    height,
    weight: {
      kg: 72,
      measuredAtMs: nowMs - SIMULATED_WEIGHT_AGE_DAYS * MS_PER_SOLAR_DAY,
      externalId: 'simulated-weight',
    },
    gender: 'male',
  };
}
