import { coachDayLabel } from '@/utils/coachContext/dayLabel';
import type { ContextText, FoodItem } from '@/utils/coachContext/types';
import { type CoachSnapshotInput, nutritionLine } from '@/utils/coachSnapshot';
import { promptLabel } from '@/utils/promptLabel';
import { prompts, promptText } from '@/utils/promptText';

export type TodayFoodInput = {
  day: Date;
  nutrition: Pick<CoachSnapshotInput, 'targets' | 'eatenToday' | 'loggedFoodToday'> | null;
  items: FoodItem[];
  omittedItemCount: number;
};

function whole(value: number): number {
  return Math.round(value);
}

function itemLine(item: FoodItem): string {
  return promptText(prompts.coachContext.shared.foodItem, {
    mealType: promptLabel(prompts.coachContext.shared.mealTypes, item.mealType),
    name: item.name,
    calories: whole(item.calories),
    protein: whole(item.protein),
    carbs: whole(item.carbs),
    fat: whole(item.fat),
  });
}

export function formatTodayFood(input: TodayFoodInput): ContextText | null {
  if (!input.nutrition) {
    return null;
  }

  const summary = nutritionLine(input.nutrition);
  if (!summary) {
    return null;
  }

  const heading = promptText(prompts.coachContext.todayFood.heading, {
    day: coachDayLabel(input.day),
  });
  const short = [heading, summary].join('\n');
  const omitted =
    input.omittedItemCount > 0
      ? [
          promptText(prompts.coachContext.todayFood.omittedEntries, {
            count: input.omittedItemCount,
          }),
        ]
      : [];
  const long = [heading, summary, ...input.items.map(itemLine), ...omitted].join('\n');

  return { short, long };
}
