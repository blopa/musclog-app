export const NUTRITION_DISPLAY_MACROS = ['carbs', 'protein', 'fats', 'fiber', 'alcohol'] as const;
export type NutritionDisplayMacro = (typeof NUTRITION_DISPLAY_MACROS)[number];

export const NUTRITION_DISPLAY_ALL = '11111';

export function binaryToSelectedMacros(binary: string): NutritionDisplayMacro[] {
  return NUTRITION_DISPLAY_MACROS.filter((_, i) => binary[i] === '1');
}

export function selectedMacrosToBinary(selected: readonly NutritionDisplayMacro[]): string {
  return NUTRITION_DISPLAY_MACROS.map((key) => (selected.includes(key) ? '1' : '0')).join('');
}

export const NUTRITION_DISPLAY_PROTEIN_ONLY = selectedMacrosToBinary(['protein']);

export function isProteinOnlyDisplay(binary: string): boolean {
  return binary === NUTRITION_DISPLAY_PROTEIN_ONLY;
}
