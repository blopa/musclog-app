import AsyncStorage from '@react-native-async-storage/async-storage';

import { MACRO_STREAK_BEST, MACRO_STREAK_STATE } from '@/constants/misc';
import { NutritionService } from '@/database/services/NutritionService';
import { utcDayKeyFromLocalDate } from '@/utils/calendarDate';
import { getDayStartMinutes } from '@/utils/foodClock';
import { foodToday } from '@/utils/foodDay';

export type MacroStreak = {
  currentStreak: number;
  bestStreak: number;
};

type MacroStreakState = {
  computedDayKey: number;
  dayStartMinutes?: number;
  currentStreak: number;
};

type StoredMacroStreakState = MacroStreakState & {
  bestStreak?: number;
};

async function readState(): Promise<StoredMacroStreakState | null> {
  try {
    const raw = await AsyncStorage.getItem(MACRO_STREAK_STATE);
    if (!raw) {
      return null;
    }

    const parsed = JSON.parse(raw) as Partial<StoredMacroStreakState>;
    if (typeof parsed.computedDayKey !== 'number' || typeof parsed.currentStreak !== 'number') {
      return null;
    }

    return parsed as StoredMacroStreakState;
  } catch {
    return null;
  }
}

async function readBest(): Promise<number> {
  try {
    const parsed = Number(await AsyncStorage.getItem(MACRO_STREAK_BEST));
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

async function writeBestIfGrew(best: number, storedBest: number): Promise<void> {
  if (best <= storedBest) {
    return;
  }

  try {
    await AsyncStorage.setItem(MACRO_STREAK_BEST, String(best));
  } catch {}
}

export async function getMacroStreak(date: Date = foodToday()): Promise<MacroStreak> {
  const todayKey = utcDayKeyFromLocalDate(date);
  const dayStartMinutes = getDayStartMinutes();
  const [stored, storedBest] = await Promise.all([readState(), readBest()]);
  const legacyBest = stored?.bestStreak ?? 0;

  if (stored?.computedDayKey === todayKey && (stored.dayStartMinutes ?? 0) === dayStartMinutes) {
    const bestStreak = Math.max(storedBest, legacyBest, stored.currentStreak);
    await writeBestIfGrew(bestStreak, storedBest);

    return { currentStreak: stored.currentStreak, bestStreak };
  }

  const currentStreak = await NutritionService.getMacroLoggingStreak(date);
  const bestStreak = Math.max(storedBest, legacyBest, currentStreak);

  const nextState: MacroStreakState = {
    computedDayKey: todayKey,
    dayStartMinutes,
    currentStreak,
  };
  try {
    await AsyncStorage.setItem(MACRO_STREAK_STATE, JSON.stringify(nextState));
  } catch {}

  await writeBestIfGrew(bestStreak, storedBest);

  return { currentStreak, bestStreak };
}
