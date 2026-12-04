import { NutritionService } from '@/database/services/NutritionService';
import { SettingsService } from '@/database/services/SettingsService';
import { readNutrition } from '@/services/coachSnapshot';
import { attempt } from '@/utils/attempt';
import { digestibleCarbs } from '@/utils/carbsConvention';
import { formatTodayFood, type TodayFoodItem } from '@/utils/coachContext/formatTodayFood';
import type { Retriever } from '@/utils/coachContext/types';
import { coachRules } from '@/utils/rules/coach';

async function readTodayItems(
  now: Date
): Promise<{ items: TodayFoodItem[]; omittedItemCount: number }> {
  const logs = [...(await NutritionService.getNutritionLogsForDateRange(now, now))].sort(
    (a, b) => a.date - b.date
  );
  const shown = logs.slice(-coachRules.retrieval.foodDayMaxItems);
  const items = await Promise.all(
    shown.map(async (log) => {
      const [nutrients, name] = await Promise.all([log.getNutrients(), log.getDisplayName()]);

      return {
        mealType: log.type,
        name,
        calories: nutrients.calories,
        protein: nutrients.protein,
        carbs: digestibleCarbs(nutrients.carbs, nutrients.fiber),
        fat: nutrients.fat,
      };
    })
  );

  return { items, omittedItemCount: logs.length - shown.length };
}

export const retrieveTodayFood: Retriever = async (request) => {
  const intuitive = await attempt(
    'todayFood.intuitive',
    () => SettingsService.getIntuitiveEatingMode(),
    true
  );
  if (intuitive) {
    return null;
  }

  const [nutrition, today] = await Promise.all([
    attempt('todayFood.nutrition', () => readNutrition(request.now), null),
    attempt('todayFood.items', () => readTodayItems(request.now), {
      items: [],
      omittedItemCount: 0,
    }),
  ]);
  const text = formatTodayFood({
    day: request.now,
    nutrition,
    items: today.items,
    omittedItemCount: today.omittedItemCount,
  });

  return text
    ? {
        ...text,
        sources: {
          short: { kind: 'foodToday', itemized: false },
          long: { kind: 'foodToday', itemized: today.items.length > 0 },
        },
      }
    : null;
};
