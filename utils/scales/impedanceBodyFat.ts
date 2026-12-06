// Derived from fud-ai (MIT); equation sources in ./broadcast/NOTICES.txt
import { isValidBodyFat } from '@/utils/nutritionCalculator';
import { nutritionRules } from '@/utils/rules/nutrition';

export type ImpedanceSex = 'male' | 'female' | null;

export interface ImpedanceInput {
  heightCm: number;
  weightKg: number;
  ohms: number;
  trained: boolean;
}

export interface FatFreeMassInput extends ImpedanceInput {
  male: boolean;
}

export interface BodyFatInput extends ImpedanceInput {
  sex: ImpedanceSex;
}

export function fatFreeMassKg({
  heightCm,
  weightKg,
  ohms,
  male,
  trained,
}: FatFreeMassInput): number {
  const index = (heightCm * heightCm) / ohms;

  if (trained) {
    return -2.261 + 0.327 * index + 0.525 * weightKg + (male ? 5.462 : 0);
  }

  if (male) {
    return -10.68 + 0.65 * index + 0.26 * weightKg + 0.02 * ohms;
  }

  return -9.53 + 0.69 * index + 0.17 * weightKg + 0.02 * ohms;
}

export function bodyFatPercentFromImpedance({
  heightCm,
  weightKg,
  ohms,
  sex,
  trained,
}: BodyFatInput): number | null {
  if (!(heightCm > 0) || !(weightKg > 0) || !(ohms > 0)) {
    return null;
  }

  const inputs = { heightCm, weightKg, ohms, trained };
  const leanKg =
    sex === null
      ? (fatFreeMassKg({ ...inputs, male: true }) + fatFreeMassKg({ ...inputs, male: false })) / 2
      : fatFreeMassKg({ ...inputs, male: sex === 'male' });

  const percent = (1 - leanKg / weightKg) * 100;

  return isValidBodyFat(percent) ? percent : null;
}

export function trainedFromActivityLevel(level: number): boolean {
  return level >= nutritionRules.scale.trainedMinActivityLevel;
}
