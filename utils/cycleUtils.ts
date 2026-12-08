import { subWeeks } from 'date-fns';

import { localCalendarDayDate } from '@/utils/calendarDate';
import type { Translate } from '@/utils/translate';

export function getPastPeriodQuickDates(t: Translate): { label: string; date: Date }[] {
  const now = new Date();
  return [
    { label: t('common.weeksAgo', { count: 4 }), date: localCalendarDayDate(subWeeks(now, 4)) },
    { label: t('common.weeksAgo', { count: 8 }), date: localCalendarDayDate(subWeeks(now, 8)) },
    { label: t('common.weeksAgo', { count: 12 }), date: localCalendarDayDate(subWeeks(now, 12)) },
  ];
}
