import { coachDayLabel } from '@/utils/coachContext/dayLabel';
import type { ContextBlock } from '@/utils/coachContext/types';
import { type CoachSnapshotInput, nutritionLine } from '@/utils/coachSnapshot';

export type TodayFoodItem = {
  mealType: string;
  name: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
};

export type TodayFoodInput = {
  day: Date;
  nutrition: Pick<CoachSnapshotInput, 'targets' | 'eatenToday' | 'loggedFoodToday'> | null;
  items: TodayFoodItem[];
  omittedItemCount: number;
};

export type TodayFoodText = Pick<ContextBlock, 'short' | 'long'>;

function whole(value: number): number {
  return Math.round(value);
}

function itemLine(item: TodayFoodItem): string {
  return `- ${item.mealType}: ${item.name}, ${whole(item.calories)} kcal, protein ${whole(item.protein)} g, carbs ${whole(item.carbs)} g net, fat ${whole(item.fat)} g.`;
}

export function formatTodayFood(input: TodayFoodInput): TodayFoodText | null {
  if (!input.nutrition) {
    return null;
  }

  const summary = nutritionLine({
    ...input.nutrition,
    weightChange: null,
    workout: null,
    trainingWeek: null,
  });
  if (!summary) {
    return null;
  }

  const heading = `Food eaten on ${coachDayLabel(input.day)}, from the app (so far today; use only these numbers):`;
  const short = [heading, summary].join('\n');
  const omitted =
    input.omittedItemCount > 0
      ? [
          `- ${input.omittedItemCount} earlier entries are not listed; the totals above include them.`,
        ]
      : [];
  const long = [heading, summary, ...input.items.map(itemLine), ...omitted].join('\n');

  return { short, long };
}
