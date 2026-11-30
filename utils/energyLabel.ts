import type { EnergyUnit } from '@/constants/settings';
import i18n from '@/lang/lang';

import { formatEnergyAmount } from './energyUnit';

export function formatEnergyWithUnitLabel(kcal: number, unit: EnergyUnit = 'kcal'): string {
  const locale = i18n.resolvedLanguage ?? i18n.language;

  return `${formatEnergyAmount(locale, kcal, unit)} ${i18n.t(
    unit === 'kj' ? 'common.energyUnit.kj' : 'common.energyUnit.kcal'
  )}`;
}
