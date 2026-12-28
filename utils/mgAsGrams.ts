import type { MicrosData } from '@/database/models/Food';
import { MILLIGRAMS_PER_GRAM } from '@/utils/nutrientUnits';
import { nutritionRules } from '@/utils/rules/nutrition';

const { impossibleAboveG } = nutritionRules.mgAsGrams;

export function repairMilligramsAsGrams(
  micros: MicrosData,
  sodiumAboveG: number = impossibleAboveG.sodium
): MicrosData | undefined {
  const limits = { ...impossibleAboveG, sodium: sodiumAboveG };
  const repaired: MicrosData = { ...micros };
  let changed = false;

  for (const key of Object.keys(limits) as (keyof typeof limits)[]) {
    const value = micros[key];
    if (value !== undefined && value > limits[key]) {
      repaired[key] = value / MILLIGRAMS_PER_GRAM;
      changed = true;
    }
  }

  return changed ? repaired : undefined;
}
