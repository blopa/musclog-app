import { coachDayLabel } from '@/utils/coachContext/dayLabel';
import type { ContextBlock } from '@/utils/coachContext/types';

export type FoodHistoryDay = {
  day: Date;
  calories: number;
  protein: number;
  carbs: number;
};

export type FoodHistoryItem = {
  mealType: string;
  name: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
};

export type FoodHistoryInput = {
  scope: 'day' | 'range';
  from: Date;
  to: Date;
  days: FoodHistoryDay[];
  averageDayCount: number;
  items: FoodHistoryItem[];
  omittedItemCount: number;
};

export type FoodHistoryText = Pick<ContextBlock, 'short' | 'long'>;

function whole(value: number): number {
  return Math.round(value);
}

function totalsText(
  day: FoodHistoryDay | { calories: number; protein: number; carbs: number }
): string {
  return `${whole(day.calories)} kcal, protein ${whole(day.protein)} g, carbs ${whole(day.carbs)} g net`;
}

function itemLine(item: FoodHistoryItem): string {
  return `- ${item.mealType}: ${item.name}, ${whole(item.calories)} kcal, protein ${whole(item.protein)} g, carbs ${whole(item.carbs)} g net, fat ${whole(item.fat)} g.`;
}

function dayScope(input: FoodHistoryInput): FoodHistoryText {
  const heading = `Food eaten on ${coachDayLabel(input.from)}, from the app (use only these numbers):`;
  const [day] = input.days;
  if (!day) {
    const empty = [heading, '- Nothing logged on this day.'].join('\n');
    return { short: empty, long: empty };
  }

  const short = [heading, `- Total: ${totalsText(day)}.`].join('\n');
  const omitted =
    input.omittedItemCount > 0
      ? [
          `- ${input.omittedItemCount} earlier entries are not listed; the total above includes them.`,
        ]
      : [];
  const long = [
    heading,
    `- Total: ${totalsText(day)}.`,
    ...input.items.map(itemLine),
    ...omitted,
  ].join('\n');

  return { short, long };
}

function rangeScope(input: FoodHistoryInput): FoodHistoryText {
  const heading = `Food history, ${coachDayLabel(input.from)} to ${coachDayLabel(input.to)}, from the app (use only these numbers):`;
  if (input.days.length === 0 || input.averageDayCount <= 0) {
    const empty = [heading, '- No food logged in these days.'].join('\n');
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
  const averageLine = `- Average per day over ${input.averageDayCount} ${input.averageDayCount === 1 ? 'day' : 'days'} with food: ${totalsText(average)}.`;
  const short = [heading, averageLine].join('\n');
  const dayLines = input.days.map((day) => `- ${coachDayLabel(day.day)}: ${totalsText(day)}.`);
  const long = [heading, averageLine, ...dayLines].join('\n');

  return { short, long };
}

export function formatFoodHistory(input: FoodHistoryInput): FoodHistoryText {
  return input.scope === 'day' ? dayScope(input) : rangeScope(input);
}
