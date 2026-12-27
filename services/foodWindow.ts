import type NutritionLog from '@/database/models/NutritionLog';
import { NutritionService } from '@/database/services/NutritionService';
import { utcNormalizedDayKey } from '@/utils/calendarDate';
import { digestibleCarbs } from '@/utils/carbsConvention';
import type { FoodItem } from '@/utils/coachContext/types';

export type FoodTotals = {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
};

export type FoodEntry = { log: NutritionLog; dayKey: number };

export type FoodEntryWithNutrients = FoodEntry & { nutrients: FoodTotals };

export async function toFoodItem({ log, nutrients }: FoodEntryWithNutrients): Promise<FoodItem> {
  return {
    mealType: log.type,
    name: await log.getDisplayName(),
    calories: nutrients.calories,
    protein: nutrients.protein,
    carbs: nutrients.carbs,
    fat: nutrients.fat,
  };
}

export function isoFromDayKey(dayKey: number): string {
  return new Date(dayKey).toISOString().slice(0, 10);
}

export async function readFoodEntries(from: Date, to: Date): Promise<FoodEntry[]> {
  const logs = await NutritionService.getNutritionLogsForDateRange(from, to);

  return logs
    .map((log) => ({ log, dayKey: utcNormalizedDayKey(log.date, log.timezone) }))
    .sort((a, b) => a.log.date - b.log.date);
}

export async function withNutrients(entry: FoodEntry): Promise<FoodEntryWithNutrients> {
  const { calories, protein, carbs, fat, fiber } = await entry.log.getNutrients();

  return {
    ...entry,
    nutrients: { calories, protein, carbs: digestibleCarbs(carbs, fiber), fat, fiber },
  };
}

export function sumNutrients(entries: readonly { nutrients: FoodTotals }[]): FoodTotals {
  return entries.reduce(
    (sum, { nutrients }) => ({
      calories: sum.calories + nutrients.calories,
      protein: sum.protein + nutrients.protein,
      carbs: sum.carbs + nutrients.carbs,
      fat: sum.fat + nutrients.fat,
      fiber: sum.fiber + nutrients.fiber,
    }),
    { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 }
  );
}

export function groupByDay<T extends FoodEntry>(entries: readonly T[]) {
  const byDay = new Map<number, T[]>();
  for (const entry of entries) {
    byDay.set(entry.dayKey, [...(byDay.get(entry.dayKey) ?? []), entry]);
  }

  return [...byDay]
    .sort(([a], [b]) => a - b)
    .map(([dayKey, dayEntries]) => ({ date: dayKey, entries: dayEntries }));
}
