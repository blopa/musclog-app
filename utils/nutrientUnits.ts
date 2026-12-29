import type { MICRONUTRIENT_FORM_KEYS } from '@/constants/micronutrientFormKeys';
import type { MicrosData } from '@/database/models/Food';

export const MILLIGRAMS_PER_GRAM = 1_000;
export const MICROGRAMS_PER_GRAM = 1_000_000;
export const SALT_G_PER_SODIUM_G = 2.5;
export const IU_PER_MICROGRAM_VITAMIN_D = 40;
export const VITAMIN_D_IU_PER_GRAM = IU_PER_MICROGRAM_VITAMIN_D * MICROGRAMS_PER_GRAM;
export const amountPer100g = (amount: number, grams: number): number => (amount * 100) / grams;

export const DIVISOR_BY_UNIT: Readonly<Record<string, number>> = {
  kilocalorie: 1,
  Gram: 1,
  Milligram: MILLIGRAMS_PER_GRAM,
  Microgram: MICROGRAMS_PER_GRAM,
};

export type MicronutrientKey = (typeof MICRONUTRIENT_FORM_KEYS)[number];
export type MicroUnit = 'g' | 'mg' | 'mcg';

const UNITS_PER_GRAM: Readonly<Record<MicroUnit, number>> = {
  g: 1,
  mg: MILLIGRAMS_PER_GRAM,
  mcg: MICROGRAMS_PER_GRAM,
};

export const MICRO_DISPLAY_UNIT = {
  sugar: 'g',
  alcohol: 'g',
  polyFat: 'g',
  monounsaturatedFat: 'g',
  saturatedFat: 'g',
  transFat: 'g',
  unsaturatedFat: 'g',
  zinc: 'mg',
  vitaminK: 'mcg',
  vitaminC: 'mg',
  vitaminB12: 'mcg',
  vitaminA: 'mcg',
  vitaminE: 'mg',
  thiamin: 'mg',
  selenium: 'mcg',
  vitaminB6: 'mg',
  pantothenicAcid: 'mg',
  niacin: 'mg',
  calcium: 'mg',
  iodine: 'mcg',
  molybdenum: 'mcg',
  vitaminD: 'mcg',
  manganese: 'mg',
  magnesium: 'mg',
  folicAcid: 'mcg',
  copper: 'mg',
  iron: 'mg',
  chromium: 'mcg',
  caffeine: 'mg',
  cholesterol: 'mg',
  phosphorus: 'mg',
  chloride: 'mg',
  folate: 'mcg',
  biotin: 'mcg',
  sodium: 'mg',
  riboflavin: 'mg',
  potassium: 'mg',
} as const satisfies Record<MicronutrientKey, MicroUnit>;

export function microFromGrams(key: MicronutrientKey, grams: number): number {
  return grams * UNITS_PER_GRAM[MICRO_DISPLAY_UNIT[key]];
}

export function microToGrams(key: MicronutrientKey, amount: number): number {
  return amount / UNITS_PER_GRAM[MICRO_DISPLAY_UNIT[key]];
}

export function statedNonNegativeNumber(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : undefined;
}

export function parseStatedNonNegativeNumber(value: unknown): number | undefined {
  if (typeof value === 'number') {
    return statedNonNegativeNumber(value);
  }

  if (typeof value === 'string' && value.trim() !== '') {
    return statedNonNegativeNumber(Number.parseFloat(value));
  }

  return undefined;
}

export function definedMicros(micros: MicrosData): MicrosData | undefined {
  const stated = Object.entries(micros).filter(([, value]) => value !== undefined);
  return stated.length > 0 ? Object.fromEntries(stated) : undefined;
}
