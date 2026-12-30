import { coachDayLabel } from '@/utils/coachContext/dayLabel';
import type { ContextText, FoodItem } from '@/utils/coachContext/types';
import { promptLabel } from '@/utils/promptLabel';
import { prompts, promptText } from '@/utils/promptText';

export type FoodHistoryDay = {
  day: Date;
  calories: number;
  protein: number;
  carbs: number;
};

export type FoodHistoryInput = {
  scope: 'day' | 'range';
  from: Date;
  to: Date;
  days: FoodHistoryDay[];
  averageDayCount: number;
  items: FoodItem[];
  omittedItemCount: number;
};

function whole(value: number): number {
  return Math.round(value);
}

function totalsText(
  day: FoodHistoryDay | { calories: number; protein: number; carbs: number }
): string {
  return promptText(prompts.coachContext.foodHistory.totals, {
    calories: whole(day.calories),
    protein: whole(day.protein),
    carbs: whole(day.carbs),
  });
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

function dayScope(input: FoodHistoryInput): ContextText {
  const heading = promptText(prompts.coachContext.foodHistory.dayHeading, {
    day: coachDayLabel(input.from),
  });
  const [day] = input.days;
  if (!day) {
    const empty = [heading, prompts.coachContext.foodHistory.nothingLoggedOnDay].join('\n');
    return { short: empty, long: empty };
  }

  const total = promptText(prompts.coachContext.foodHistory.dayTotal, { totals: totalsText(day) });
  const short = [heading, total].join('\n');
  const omitted =
    input.omittedItemCount > 0
      ? [
          promptText(prompts.coachContext.foodHistory.omittedEntries, {
            count: input.omittedItemCount,
          }),
        ]
      : [];
  const long = [heading, total, ...input.items.map(itemLine), ...omitted].join('\n');

  return { short, long };
}

function rangeScope(input: FoodHistoryInput): ContextText {
  const heading = promptText(prompts.coachContext.foodHistory.rangeHeading, {
    from: coachDayLabel(input.from),
    to: coachDayLabel(input.to),
  });
  if (input.days.length === 0 || input.averageDayCount <= 0) {
    const empty = [heading, prompts.coachContext.foodHistory.nothingLoggedInRange].join('\n');
    return { short: empty, long: empty };
  }

  const totals = input.days.reduce(
    (sum, day) => ({
      calories: sum.calories + day.calories,
      protein: sum.protein + day.protein,
      carbs: sum.carbs + day.carbs,
    }),
    { calories: 0, protein: 0, carbs: 0 }
  );
  const average = {
    calories: totals.calories / input.averageDayCount,
    protein: totals.protein / input.averageDayCount,
    carbs: totals.carbs / input.averageDayCount,
  };
  const averageTemplate =
    input.averageDayCount === 1
      ? prompts.coachContext.foodHistory.averageOneDay
      : prompts.coachContext.foodHistory.averageManyDays;
  const averageLine = promptText(averageTemplate, {
    count: input.averageDayCount,
    totals: totalsText(average),
  });
  const short = [heading, averageLine].join('\n');
  const dayLines = input.days.map((day) =>
    promptText(prompts.coachContext.foodHistory.dayLine, {
      day: coachDayLabel(day.day),
      totals: totalsText(day),
    })
  );
  const long = [heading, averageLine, ...dayLines].join('\n');

  return { short, long };
}

export function formatFoodHistory(input: FoodHistoryInput): ContextText {
  return input.scope === 'day' ? dayScope(input) : rangeScope(input);
}
