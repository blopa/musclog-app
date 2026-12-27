import type { MicrosData } from '@/database/models/Food';

export const MILLIGRAMS_PER_GRAM = 1_000;
export const MICROGRAMS_PER_GRAM = 1_000_000;
export const SALT_G_PER_SODIUM_G = 2.5;
export const IU_PER_MICROGRAM_VITAMIN_D = 40;
export const VITAMIN_D_IU_PER_GRAM = IU_PER_MICROGRAM_VITAMIN_D * MICROGRAMS_PER_GRAM;

export const DIVISOR_BY_UNIT: Readonly<Record<string, number>> = {
  kilocalorie: 1,
  Gram: 1,
  Milligram: MILLIGRAMS_PER_GRAM,
  Microgram: MICROGRAMS_PER_GRAM,
};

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
