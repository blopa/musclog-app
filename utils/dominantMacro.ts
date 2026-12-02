import { CALORIES_FOR_CARBS, CALORIES_FOR_FAT, CALORIES_FOR_PROTEIN } from '@/constants/nutrition';
import { digestibleCarbs } from '@/utils/carbsConvention';

export type DominantMacro = 'protein' | 'carbs' | 'fat';

export type MacroGrams = {
  protein?: number | null;
  carbs?: number | null;
  fat?: number | null;
  fiber?: number | null;
};

function grams(value: number | null | undefined): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : 0;
}

export function dominantMacro(macros: MacroGrams): DominantMacro | null {
  const calories: Record<DominantMacro, number> = {
    protein: grams(macros.protein) * CALORIES_FOR_PROTEIN,
    carbs: digestibleCarbs(grams(macros.carbs), grams(macros.fiber)) * CALORIES_FOR_CARBS,
    fat: grams(macros.fat) * CALORIES_FOR_FAT,
  };

  let winner: DominantMacro | null = null;
  let most = 0;

  for (const macro of ['protein', 'carbs', 'fat'] as const) {
    if (calories[macro] > most) {
      winner = macro;
      most = calories[macro];
    }
  }

  return winner;
}
