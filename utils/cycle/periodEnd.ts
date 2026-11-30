import { addCalendarDays } from './dates';
import type { CyclePeriodInput, PeriodEndKind } from './types';

export interface EndChoice {
  kind: PeriodEndKind;
  date: number | null;
}

export function resolveEnd(
  choice: EndChoice,
  startDate: number,
  usualDuration: number
): { endDate: number | null; endKind: PeriodEndKind } {
  switch (choice.kind) {
    case 'open':
      return { endDate: null, endKind: 'open' };
    case 'unknown':
      return { endDate: null, endKind: 'unknown' };
    case 'estimated':
      return { endDate: addCalendarDays(startDate, usualDuration - 1), endKind: 'estimated' };
    case 'logged':
      return { endDate: Math.max(choice.date ?? startDate, startDate), endKind: 'logged' };
  }
}

export function endChoiceOf(period: Pick<CyclePeriodInput, 'endDate' | 'endKind'>): EndChoice {
  const kind = period.endKind ?? (period.endDate == null ? 'open' : 'logged');

  return { kind, date: period.endDate };
}
