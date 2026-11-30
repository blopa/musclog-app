export interface YearWorkoutInput {
  id: string;
  name: string;
  startedAt: number;
  completedAt: number | null;
  timezone: string | null;
  isCardio: boolean;
  timeKnown: boolean;
  durationKnown: boolean;
  sets: YearSetInput[];
}

export interface YearSetInput {
  exerciseId: string;
  exerciseName: string;
  weightKg: number;
  reps: number;
  isWorkingSet: boolean;
}

export interface YearPersonalRecordInput {
  exerciseId: string;
  achievedAt: number;
}

export interface YearNutritionDayInput {
  day: string;
  meals: number;
}

export const YEAR_MEAL_TYPES = ['breakfast', 'lunch', 'dinner', 'snack', 'other'] as const;
export type YearMealType = (typeof YEAR_MEAL_TYPES)[number];

export interface YearMealEntryInput {
  day: string;
  type: string;
}

export interface YearNutritionTotalsInput {
  proteinG: number;
  carbsG: number;
  fatG: number;
}

export interface YearWeighInInput {
  date: number;
  weightKg: number;
}

export interface YearInReviewInput {
  year: number;
  workouts: readonly YearWorkoutInput[];
  personalRecords: readonly YearPersonalRecordInput[];
  nutritionDays: readonly YearNutritionDayInput[];
  mealEntries: readonly YearMealEntryInput[];
  nutritionTotals: YearNutritionTotalsInput | null;
  firstWeighIn: YearWeighInInput | null;
  lastWeighIn: YearWeighInInput | null;
}

export type TrainingTimeBucket = 'morning' | 'afternoon' | 'evening' | 'night';

export interface YearInReview {
  year: number;
  sessions: number | null;
  activeDays: number | null;
  workoutDays: { day: string; value: number }[];
  longestWeeklyStreak: number | null;
  totalVolumeKg: number | null;
  trainingSeconds: number | null;
  topExercises: { exerciseId: string; name: string; sets: number }[];
  personalRecords: number | null;
  busiestMonth: { month: number; sessions: number } | null;
  favouriteTrainingTime: TrainingTimeBucket | null;
  trainingTimeCounts: Record<TrainingTimeBucket, number> | null;
  mealsLogged: number | null;
  nutritionDaysLogged: number | null;
  nutritionDays: { day: string; value: number }[];
  longestFoodStreakDays: number | null;
  mealTypeDays: Record<YearMealType, number> | null;
  favouriteMealType: YearMealType | null;
  macroGrams: { protein: number; carbs: number; fat: number } | null;
  weightChangeKg: number | null;
  hasContent: boolean;
}
