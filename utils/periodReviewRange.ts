import { subDays } from 'date-fns';

import type { AiProviderKind } from '@/constants/ai';
import { coachRules } from '@/utils/rules/coach';

import { formatLocalCalendarDayIso, parseLocalCalendarDate } from './calendarDate';

export type PeriodReviewAreas = { training: boolean; nutrition: boolean };

export function periodReviewLimits(provider?: AiProviderKind) {
  const { maxDays, onDeviceMaxDays, maxWorkouts, onDeviceMaxWorkouts } = coachRules.periodReview;

  return provider === 'on-device'
    ? { maxDays: onDeviceMaxDays, maxWorkouts: onDeviceMaxWorkouts }
    : { maxDays, maxWorkouts };
}

export function clampReviewStart(startDate: string, endDate: string, maxDays: number): string {
  const earliest = formatLocalCalendarDayIso(subDays(parseLocalCalendarDate(endDate), maxDays - 1));

  return startDate < earliest ? earliest : startDate;
}
