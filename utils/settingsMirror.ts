import AsyncStorage from '@react-native-async-storage/async-storage';

import { SETTINGS_MIRROR_STORAGE_KEY } from '@/constants/misc';
import type { ThemeOption, Units } from '@/constants/settings';
import {
  DEFAULT_TRACKING_FOCUS,
  parseTrackingFocus,
  type TrackingFocus,
} from '@/constants/trackingFocus';
import { createListeners } from '@/utils/createListeners';
import { parseDayStartMinutes, setDayStartMinutes } from '@/utils/dayStart';
import { normalizeThemeOption } from '@/utils/themeSelection';

export type MirroredSettings = {
  theme: ThemeOption;
  themePlated: boolean | null;
  themeBackground: boolean | null;
  language: string;
  units: Units;
  appLockScopesRaw: string;
  trackingFocus: TrackingFocus;
  dayStartMinutes: number;
};

let snapshot: MirroredSettings | null = null;
let hydration: Promise<void> | null = null;
const { subscribe, notify } = createListeners();

function parseOptionalBoolean(value: unknown): boolean | null | undefined {
  if (value === undefined || value === null) {
    return null;
  }

  return typeof value === 'boolean' ? value : undefined;
}

function parseMirror(raw: string): MirroredSettings | null {
  const parsed = JSON.parse(raw) as Partial<MirroredSettings> | null;
  const themePlated = parseOptionalBoolean(parsed?.themePlated);
  const themeBackground = parseOptionalBoolean(parsed?.themeBackground);
  if (
    typeof parsed?.theme !== 'string' ||
    themePlated === undefined ||
    themeBackground === undefined ||
    typeof parsed.language !== 'string' ||
    parsed.language === '' ||
    (parsed.units !== 'metric' && parsed.units !== 'imperial') ||
    typeof parsed.appLockScopesRaw !== 'string' ||
    (parsed.trackingFocus !== undefined && typeof parsed.trackingFocus !== 'string')
  ) {
    return null;
  }

  return {
    theme: normalizeThemeOption(parsed.theme),
    themePlated,
    themeBackground,
    language: parsed.language,
    units: parsed.units,
    appLockScopesRaw: parsed.appLockScopesRaw,
    trackingFocus:
      parsed.trackingFocus === undefined
        ? DEFAULT_TRACKING_FOCUS
        : parseTrackingFocus(parsed.trackingFocus),
    dayStartMinutes: parseDayStartMinutes(parsed.dayStartMinutes),
  };
}

async function readMirror(): Promise<void> {
  try {
    const raw = await AsyncStorage.getItem(SETTINGS_MIRROR_STORAGE_KEY);
    if (!raw || snapshot) {
      return;
    }

    const mirror = parseMirror(raw);
    if (mirror) {
      snapshot = mirror;
      setDayStartMinutes(mirror.dayStartMinutes);
      notify();
    }
  } catch {}
}

export function hydrateSettingsMirror(): Promise<void> {
  hydration ??= readMirror();
  return hydration;
}

export function getSettingsMirror(): MirroredSettings | null {
  return snapshot;
}

export const subscribeToSettingsMirror = subscribe;

export function getServerSettingsMirror(): null {
  return null;
}

export function recordSettingsMirror(next: MirroredSettings): void {
  setDayStartMinutes(next.dayStartMinutes);

  if (
    snapshot?.theme === next.theme &&
    snapshot.themePlated === next.themePlated &&
    snapshot.themeBackground === next.themeBackground &&
    snapshot.language === next.language &&
    snapshot.units === next.units &&
    snapshot.appLockScopesRaw === next.appLockScopesRaw &&
    snapshot.trackingFocus === next.trackingFocus &&
    snapshot.dayStartMinutes === next.dayStartMinutes
  ) {
    return;
  }

  snapshot = next;
  notify();
  AsyncStorage.setItem(SETTINGS_MIRROR_STORAGE_KEY, JSON.stringify(next)).catch(() => {});
}
