import { MS_PER_SOLAR_DAY } from '@/utils/calendarDate';

import { periodLastDay } from './periodRules';
import type { CyclePeriodInput } from './types';

export type PeriodBand = 'period' | 'before' | 'other';

export const BEFORE_PERIOD_DAYS = 5;

export function periodBandAt(periods: CyclePeriodInput[], day: number): PeriodBand {
  for (const period of periods) {
    if (day >= period.startDate && day <= periodLastDay(period)) {
      return 'period';
    }
  }

  for (const period of periods) {
    const gap = Math.round((period.startDate - day) / MS_PER_SOLAR_DAY);
    if (gap >= 1 && gap <= BEFORE_PERIOD_DAYS) {
      return 'before';
    }
  }

  return 'other';
}
