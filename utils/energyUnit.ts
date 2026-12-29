import { formatAppInteger } from 'platework/src/utils/formatAppNumber';

import type { EnergyUnit } from '@/constants/settings';

export const KJ_PER_KCAL = 4.184;

export function kcalToKj(kcal: number): number {
  return kcal * KJ_PER_KCAL;
}

export function kjToKcal(kj: number): number {
  return kj / KJ_PER_KCAL;
}

export function energyToDisplay(kcal: number, unit: EnergyUnit): number {
  return unit === 'kj' ? kcalToKj(kcal) : kcal;
}

export function displayToEnergyKcal(value: number, unit: EnergyUnit): number {
  return unit === 'kj' ? kjToKcal(value) : value;
}

export function formatEnergyAmount(
  locale: string,
  kcal: number,
  unit: EnergyUnit,
  options?: Intl.NumberFormatOptions
): string {
  return formatAppInteger(locale, Math.round(energyToDisplay(kcal, unit)), options);
}

export function energyKcalAfterEdit(
  originalKcal: number,
  enteredDisplayValue: number,
  unit: EnergyUnit
): number {
  if (Math.round(energyToDisplay(originalKcal, unit)) === Math.round(enteredDisplayValue)) {
    return originalKcal;
  }

  return Math.round(displayToEnergyKcal(enteredDisplayValue, unit));
}
