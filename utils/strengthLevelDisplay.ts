import type { Units } from '@/constants/settings';
import { STRENGTH_LEVELS, type StrengthGrade, type StrengthLevel } from '@/utils/strengthLevel';
import { kgToDisplay } from '@/utils/unitConversion';

const DISPLAY_STEP: Record<Units, number> = { metric: 0.5, imperial: 1 };

export function nextLevelDisplay(kg: number, units: Units): number {
  const step = DISPLAY_STEP[units];
  const inUnits = kgToDisplay(kg, units);
  return Math.ceil(inUnits / step - 1e-9) * step;
}

export type StrengthLevelWording =
  | { kind: 'single'; level: StrengthLevel }
  | { kind: 'range'; lower: StrengthLevel; upper: StrengthLevel };

export function strengthLevelWording(grade: StrengthGrade): StrengthLevelWording {
  if (grade.upperLevel === null) {
    return { kind: 'single', level: grade.level };
  }

  const first = STRENGTH_LEVELS.indexOf(grade.level);
  const second = STRENGTH_LEVELS.indexOf(grade.upperLevel);
  return first <= second
    ? { kind: 'range', lower: grade.level, upper: grade.upperLevel }
    : { kind: 'range', lower: grade.upperLevel, upper: grade.level };
}

export function strengthLevelIndex(level: StrengthLevel): number {
  return STRENGTH_LEVELS.indexOf(level);
}
