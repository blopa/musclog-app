import { DailySummaryCard } from './DailySummaryCard';

const PLACEHOLDER_MACRO = { value: 100, goal: 200 };
const PLACEHOLDER_MACROS = {
  protein: PLACEHOLDER_MACRO,
  carbs: PLACEHOLDER_MACRO,
  fats: PLACEHOLDER_MACRO,
  fiber: PLACEHOLDER_MACRO,
};
const PLACEHOLDER_CALORIES = { consumed: 1000, goal: 2000 };
const PLACEHOLDER_AVERAGES = { calories: 1000, protein: 100, carbs: 100, fats: 100, fiber: 10 };

type DailySummaryCardSkeletonProps = {
  nutritionDisplay: string;
  withWeeklyAverages?: boolean;
};

export function DailySummaryCardSkeleton({
  nutritionDisplay,
  withWeeklyAverages = false,
}: DailySummaryCardSkeletonProps) {
  return (
    <DailySummaryCard
      isLoading
      calories={PLACEHOLDER_CALORIES}
      macros={PLACEHOLDER_MACROS}
      nutritionDisplay={nutritionDisplay}
      weeklyAverages={withWeeklyAverages ? PLACEHOLDER_AVERAGES : undefined}
    />
  );
}
