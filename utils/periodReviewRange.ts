import { subDays } from 'date-fns';

import type { ProviderPolicy } from '@/utils/providerPolicy';
import { coachRules } from '@/utils/rules/coach';

import { formatLocalCalendarDayIso, parseLocalCalendarDate } from './calendarDate';

export type PeriodReviewAreas = { training: boolean; nutrition: boolean };

export function periodReviewLimits({ reviewsShortPeriods }: ProviderPolicy) {
  const { maxDays, onDeviceMaxDays, maxWorkouts, onDeviceMaxWorkouts } = coachRules.periodReview;

  return reviewsShortPeriods
    ? { maxDays: onDeviceMaxDays, maxWorkouts: onDeviceMaxWorkouts }
    : { maxDays, maxWorkouts };
}

export function periodReviewStart(startDate: string, endDate: string, maxDays: number): string {
  const earliest = formatLocalCalendarDayIso(subDays(parseLocalCalendarDate(endDate), maxDays - 1));

  return startDate < earliest ? earliest : startDate;
}
