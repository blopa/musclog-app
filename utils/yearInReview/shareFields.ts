import type { YearInReview } from '@/utils/yearInReview/types';

export interface ShareFieldOptions {
  includeWeight: boolean;
  includeNutrition: boolean;
}

export interface YearShareFields {
  year: number;
  sessions: number | null;
  activeDays: number | null;
  totalVolumeKg: number | null;
  topExercise: { name: string; sets: number } | null;
  personalRecords: number | null;
  weightChangeKg: number | null;
  mealsLogged: number | null;
  nutritionDaysLogged: number | null;
  proteinGrams: number | null;
}

export function selectShareFields(
  review: YearInReview,
  { includeWeight, includeNutrition }: ShareFieldOptions
): YearShareFields {
  const [top] = review.topExercises;

  return {
    year: review.year,
    sessions: review.sessions,
    activeDays: review.activeDays,
    totalVolumeKg: review.totalVolumeKg,
    topExercise: top ? { name: top.name, sets: top.sets } : null,
    personalRecords: review.personalRecords,
    weightChangeKg: includeWeight ? review.weightChangeKg : null,
    mealsLogged: includeNutrition ? review.mealsLogged : null,
    nutritionDaysLogged: includeNutrition ? review.nutritionDaysLogged : null,
    proteinGrams: includeNutrition ? (review.macroGrams?.protein ?? null) : null,
  };
}
