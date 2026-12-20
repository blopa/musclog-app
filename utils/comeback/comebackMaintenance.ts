import { differenceInCalendarDays } from 'date-fns';

import type { ComebackState } from '@/utils/comeback/comebackState';
import { progressionRules } from '@/utils/rules/progression';

export function beginMaintenance(state: ComebackState, now: number): ComebackState {
  return {
    ...state,
    status: 'ended',
    endedAt: now,
    support: { ...state.support, maintenanceAt: now },
  };
}

export const maintenanceWeeks = Math.ceil(progressionRules.comeback.maintenanceDays / 7);

export const offersMaintenanceReview = (week: number) =>
  week <= progressionRules.comeback.maintenanceEarlyReviewWeeks || week === maintenanceWeeks;

export function maintenanceWeek(state: ComebackState, now: number): number | null {
  const started = state.support.maintenanceAt;
  if (state.status !== 'ended' || started === undefined || state.support.maintenanceDismissed) {
    return null;
  }

  const days = differenceInCalendarDays(now, started);
  return days >= 0 && days < progressionRules.comeback.maintenanceDays
    ? Math.floor(days / 7) + 1
    : null;
}
