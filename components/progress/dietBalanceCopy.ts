import type { TFunction } from 'i18next';

import type { Theme } from '@/theme';
import type {
  CoreMicroKey,
  DietQualityBand,
  DietQualityComponentId,
  DietQualityCoverageBadge,
  DietQualityTrend,
} from '@/utils/dietQuality/types';

export const DIET_BALANCE_BAND_KEYS = {
  strong: 'dietBalance.bands.strong',
  solid: 'dietBalance.bands.solid',
  moderate: 'dietBalance.bands.moderate',
  diversify: 'dietBalance.bands.diversify',
} as const satisfies Record<DietQualityBand, string>;

export const DIET_BALANCE_COVERAGE_KEYS = {
  high: 'dietBalance.coverage.high',
  partial: 'dietBalance.coverage.partial',
  estimated: 'dietBalance.coverage.estimated',
} as const satisfies Record<DietQualityCoverageBadge, string>;

export const DIET_BALANCE_COMPONENT_KEYS = {
  fiber: 'dietBalance.components.fiber',
  micros: 'dietBalance.components.micros',
  saturatedFat: 'dietBalance.components.saturatedFat',
  sodium: 'dietBalance.components.sodium',
  sugar: 'dietBalance.components.sugar',
  protein: 'dietBalance.components.protein',
} as const satisfies Record<DietQualityComponentId, string>;

export const DIET_BALANCE_OPPORTUNITY_KEYS = {
  fiber: 'dietBalance.opportunities.fiber',
  micros: 'dietBalance.opportunities.micros',
  saturatedFat: 'dietBalance.opportunities.saturatedFat',
  sodium: 'dietBalance.opportunities.sodium',
  sugar: 'dietBalance.opportunities.sugar',
  protein: 'dietBalance.opportunities.protein',
} as const satisfies Record<DietQualityComponentId, string>;

export const DIET_BALANCE_MICRO_KEYS = {
  potassium: 'dietBalance.microNames.potassium',
  calcium: 'dietBalance.microNames.calcium',
  iron: 'dietBalance.microNames.iron',
  magnesium: 'dietBalance.microNames.magnesium',
  zinc: 'dietBalance.microNames.zinc',
  vitaminA: 'dietBalance.microNames.vitaminA',
  vitaminC: 'dietBalance.microNames.vitaminC',
  vitaminD: 'dietBalance.microNames.vitaminD',
  vitaminE: 'dietBalance.microNames.vitaminE',
  vitaminK: 'dietBalance.microNames.vitaminK',
  vitaminB12: 'dietBalance.microNames.vitaminB12',
  folate: 'dietBalance.microNames.folate',
} as const satisfies Record<CoreMicroKey, string>;

export const DIET_BALANCE_UNIT_KEYS = {
  mg: 'dietBalance.units.mg',
  mcg: 'dietBalance.units.mcg',
} as const satisfies Record<'mg' | 'mcg', string>;

export function getBandToneColor(band: DietQualityBand, theme: Theme): string {
  switch (band) {
    case 'strong':
      return theme.colors.status.success;
    case 'solid':
      return theme.colors.accent.primary;
    case 'moderate':
      return theme.colors.status.info;
    case 'diversify':
      return theme.colors.text.secondary;
  }
}

export function formatMicroAmount(
  value: number,
  formatGroupedInteger: (value: number) => string,
  formatRoundedDecimal: (value: number, fractionDigits: number) => string
): string {
  return value >= 100 ? formatGroupedInteger(Math.round(value)) : formatRoundedDecimal(value, 1);
}

export function formatTrendText(
  trend: DietQualityTrend,
  t: TFunction,
  formatInteger: (value: number) => string
): string {
  const points = formatInteger(Math.round(Math.abs(trend.delta)));
  if (trend.direction === 'up') {
    return t('dietBalance.trend.up', { points });
  }

  if (trend.direction === 'down') {
    return t('dietBalance.trend.down', { points });
  }

  return t('dietBalance.trend.similar');
}
