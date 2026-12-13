import AsyncStorage from '@react-native-async-storage/async-storage';

import { HEALTH_CONNECT_PERMISSION_DISMISSALS } from '@/constants/misc';

/**
 * Android stops showing the Health Connect permission sheet to an app once the person has
 * dismissed it twice in a row; later requests return at once without a sheet. After that the only
 * way to grant access is Health Connect's own settings, so the app has to stop offering the sheet.
 */
export const PERMISSION_DISMISSALS_BEFORE_LOCKOUT = 2;

export function countsAsDismissal(outcome: {
  grantedBefore: number;
  grantedAfter: number;
  deniedAfter: number;
}): boolean {
  return outcome.deniedAfter > 0 && outcome.grantedAfter <= outcome.grantedBefore;
}

export function isPermissionPromptLocked(dismissals: number): boolean {
  return dismissals >= PERMISSION_DISMISSALS_BEFORE_LOCKOUT;
}

export async function getPermissionDismissals(): Promise<number> {
  try {
    const raw = await AsyncStorage.getItem(HEALTH_CONNECT_PERMISSION_DISMISSALS);
    const parsed = raw === null ? 0 : parseInt(raw, 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

export async function resetPermissionDismissals(): Promise<void> {
  try {
    await AsyncStorage.removeItem(HEALTH_CONNECT_PERMISSION_DISMISSALS);
  } catch {
    // Nothing to undo if storage is unavailable.
  }
}

/**
 * Records what a permission request ended in and returns the new run of dismissals. Any request
 * that gained access ends the run, since the sheet was clearly still showing.
 */
export async function recordPermissionOutcome(outcome: {
  grantedBefore: number;
  grantedAfter: number;
  deniedAfter: number;
}): Promise<number> {
  const next = countsAsDismissal(outcome) ? (await getPermissionDismissals()) + 1 : 0;
  try {
    if (next === 0) {
      await AsyncStorage.removeItem(HEALTH_CONNECT_PERMISSION_DISMISSALS);
    } else {
      await AsyncStorage.setItem(HEALTH_CONNECT_PERMISSION_DISMISSALS, String(next));
    }
  } catch {
    // The counter is a hint; losing it only means the sheet is offered once more.
  }

  return next;
}
