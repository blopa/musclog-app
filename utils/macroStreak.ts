import AsyncStorage from '@react-native-async-storage/async-storage';

import { MACRO_STREAK_BEST, MACRO_STREAK_STATE } from '@/constants/misc';
import { NutritionService } from '@/database/services/NutritionService';
import { utcDayKeyFromLocalDate } from '@/utils/calendarDate';

export type MacroStreak = {
  currentStreak: number;
  bestStreak: number;
};

type MacroStreakState = MacroStreak & {
  computedDayKey: number;
};

async function readState(): Promise<MacroStreakState | null> {
  try {
    const raw = await AsyncStorage.getItem(MACRO_STREAK_STATE);
    if (!raw) {
      return null;
    }

    const parsed = JSON.parse(raw) as Partial<MacroStreakState>;
    if (
      typeof parsed.computedDayKey !== 'number' ||
      typeof parsed.currentStreak !== 'number' ||
      typeof parsed.bestStreak !== 'number'
    ) {
      return null;
    }

    return parsed as MacroStreakState;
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

async function writeBest(best: number): Promise<void> {
  try {
    await AsyncStorage.setItem(MACRO_STREAK_BEST, String(best));
  } catch {}
}

export async function getMacroStreak(date: Date = new Date()): Promise<MacroStreak> {
  const todayKey = utcDayKeyFromLocalDate(date);
  const [stored, storedBest] = await Promise.all([readState(), readBest()]);

  if (stored && stored.computedDayKey === todayKey) {
    const bestStreak = Math.max(stored.bestStreak, storedBest);
    if (bestStreak > storedBest) {
      await writeBest(bestStreak);
    }

    return { currentStreak: stored.currentStreak, bestStreak };
  }

  const currentStreak = await NutritionService.getMacroLoggingStreak(date);
  const bestStreak = Math.max(stored?.bestStreak ?? 0, storedBest, currentStreak);

  const nextState: MacroStreakState = { computedDayKey: todayKey, currentStreak, bestStreak };
  try {
    await AsyncStorage.setItem(MACRO_STREAK_STATE, JSON.stringify(nextState));
  } catch {}

  await writeBest(bestStreak);

  return { currentStreak, bestStreak };
}
