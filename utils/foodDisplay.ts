import type { Units } from '@/constants/settings';
import Food from '@/database/models/Food';
import { DEFAULT_LANG } from '@/lang/lang';

import { formatDisplayGrams } from './formatDisplayWeight';
import { getMassUnitLabel } from './unitConversion';

export async function getFoodServingDisplay(
  food: Food,
  units: Units = 'metric',
  locale: string = DEFAULT_LANG
): Promise<string> {
  try {
    const defaultPortion = await food.getDefaultPortionAsync();
    if (defaultPortion) {
      const unit = getMassUnitLabel(units);
      const amount = formatDisplayGrams(locale, units, defaultPortion.gramWeight ?? 100);
      return `${amount} ${unit} ${defaultPortion.name}`;
    }
  } catch (error) {
    console.error('Error getting serving display:', error);
  }

  const unit = getMassUnitLabel(units);
  return `${formatDisplayGrams(locale, units, 100)} ${unit}`;
}

export function getSimpleServingDisplay(
  gramWeight: number = 100,
  units: Units = 'metric',
  locale: string = DEFAULT_LANG
): string {
  const unit = getMassUnitLabel(units);
  return `${formatDisplayGrams(locale, units, gramWeight)} ${unit}`;
}
