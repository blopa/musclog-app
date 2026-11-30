import AsyncStorage from '@react-native-async-storage/async-storage';

import { MACRO_STREAK_STATE } from '@/constants/misc';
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

export async function getMacroStreak(date: Date = new Date()): Promise<MacroStreak> {
  const todayKey = utcDayKeyFromLocalDate(date);
  const stored = await readState();

  if (stored && stored.computedDayKey === todayKey) {
    return { currentStreak: stored.currentStreak, bestStreak: stored.bestStreak };
  }

  const currentStreak = await NutritionService.getMacroLoggingStreak(date);
  const bestStreak = Math.max(stored?.bestStreak ?? 0, currentStreak);

  const nextState: MacroStreakState = { computedDayKey: todayKey, currentStreak, bestStreak };
  try {
    await AsyncStorage.setItem(MACRO_STREAK_STATE, JSON.stringify(nextState));
  } catch {}

  return { currentStreak, bestStreak };
}
