export type NutritionOverviewFigures = {
  key: 'leftBoth' | 'leftProteinMet' | 'overProteinLeft' | 'overProteinMet';
  calories: number;
  protein: number;
};

export function nutritionOverviewFigures({
  consumedCalories,
  consumedProtein,
  goalCalories,
  goalProtein,
}: {
  consumedCalories: number;
  consumedProtein: number;
  goalCalories: number;
  goalProtein: number;
}): NutritionOverviewFigures | null {
  if (consumedCalories <= 0 || goalCalories <= 0) {
    return null;
  }

  const caloriesLeft = Math.round(goalCalories - consumedCalories);
  const proteinLeft = Math.max(0, Math.round(goalProtein - consumedProtein));
  const isOver = caloriesLeft < 0;
  const proteinMet = proteinLeft === 0;
  const whenOver = proteinMet ? 'overProteinMet' : 'overProteinLeft';
  const whenUnder = proteinMet ? 'leftProteinMet' : 'leftBoth';

  return {
    key: isOver ? whenOver : whenUnder,
    calories: Math.abs(caloriesLeft),
    protein: proteinLeft,
  };
}
