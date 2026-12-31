import type { DocumentRows } from '../../../../utils/cloud/documentRows';
import { isLive } from '../rows';

const KG_PER_LB = 0.45359237;

export type WeightUnit = 'kg' | 'lb';

export interface Preferences {
  weightUnit: WeightUnit;
  countsFastedDays: boolean;
  hidesCalories: boolean;
}

export function preferencesIn(profile: DocumentRows): Preferences {
  const setting = (type: string) =>
    (profile.settings ?? []).find((row) => isLive(row) && row.type === type)?.value;

  return {
    weightUnit: setting('unit_system') === 'imperial' ? 'lb' : 'kg',
    countsFastedDays: String(setting('enable_fasted_day')) === 'true',
    hidesCalories: String(setting('intuitive_eating_mode')) === 'true',
  };
}

export const toKg = (weight: number, unit: WeightUnit): number =>
  unit === 'kg' ? weight : weight * KG_PER_LB;

export const fromKg = (kg: number, unit: WeightUnit): number =>
  Math.round((unit === 'kg' ? kg : kg / KG_PER_LB) * 100) / 100;
