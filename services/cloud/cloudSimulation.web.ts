import { saveCloudState, startCloudState, turnCloudOff } from './cloudState';

const STORAGE_KEY = 'musclog_cloud_simulation';
const SIMULATIONS = ['off', 'on', 'lapsed', 'paused', 'phoneLimit', 'otherSignIn'] as const;
const SYNCED_AGO_MS = 5 * 60_000;

export type CloudSimulation = (typeof SIMULATIONS)[number];

export function readCloudSimulation(): CloudSimulation | null {
  const isAllowed = __DEV__ || process.env.EXPO_PUBLIC_SCREENSHOT_MODE === '1';

  if (!isAllowed || typeof window === 'undefined') {
    return null;
  }

  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    return SIMULATIONS.find((name) => name === stored) ?? null;
  } catch {
    return null;
  }
}

export async function startCloudSimulation(simulation: CloudSimulation): Promise<void> {
  window.localStorage.setItem(STORAGE_KEY, simulation);

  if (simulation !== 'on' && simulation !== 'lapsed' && simulation !== 'paused') {
    await turnCloudOff();
    return;
  }

  await startCloudState();
  await saveCloudState({
    hasJoined: true,
    lastSyncedAt: Date.now() - SYNCED_AGO_MS,
    hasLapsed: simulation === 'lapsed',
    push: simulation === 'paused' ? 'paused' : 'stored',
  });
}
