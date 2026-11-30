import { Q } from '@nozbe/watermelondb';

import type { DayKeyRange } from '@/utils/calendarDate';

export function dayRangeClauses(
  range: Pick<DayKeyRange, 'lowerMs' | 'upperMs'>,
  column = 'date'
): Q.Clause[] {
  return [Q.where(column, Q.gte(range.lowerMs)), Q.where(column, Q.lt(range.upperMs))];
}
