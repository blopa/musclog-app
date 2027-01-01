import { SETTINGS } from '@/constants/settingDefinitions';
import { SettingsService } from '@/database/services/SettingsService';
import { readNutrition } from '@/services/coachSnapshot';
import { readFoodEntries, toFoodItem, withNutrients } from '@/services/foodWindow';
import { attempt } from '@/utils/attempt';
import { formatTodayFood } from '@/utils/coachContext/formatTodayFood';
import type { FoodItem, Retriever } from '@/utils/coachContext/types';
import { foodToday } from '@/utils/foodDay';
import { coachRules } from '@/utils/rules/coach';

async function readTodayItems(now: Date): Promise<{ items: FoodItem[]; omittedItemCount: number }> {
  const entries = await readFoodEntries(foodToday(now), foodToday(now));
  const shown = entries.slice(-coachRules.retrieval.foodDayMaxItems);
  const items = await Promise.all(
    shown.map(async (entry) => toFoodItem(await withNutrients(entry)))
  );

  return { items, omittedItemCount: entries.length - shown.length };
}

export const retrieveTodayFood: Retriever = async (request) => {
  const intuitive = await attempt(
    'todayFood.intuitive',
    () => SettingsService.get(SETTINGS.intuitiveEatingMode),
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
