import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { localCalendarDayDate, localCalendarDayPlusDays } from '@/utils/calendarDate';

export function useVoiceDayChoice(initialDay: Date) {
  const { t, i18n } = useTranslation();
  const locale = i18n.resolvedLanguage ?? i18n.language;
  const today = localCalendarDayDate(new Date());
  const days = [today, localCalendarDayPlusDays(today, -1)];
  if (!days.some((day) => day.getTime() === initialDay.getTime())) {
    days.push(initialDay);
  }

  const [dayTime, setDayTime] = useState(() => initialDay.getTime());

  const dayLabel = (day: Date) => {
    if (day.getTime() === today.getTime()) {
      return t('common.today');
    }

    if (day.getTime() === days[1].getTime()) {
      return t('common.yesterday');
    }

    return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short' }).format(day);
  };

  return { days, dayTime, setDayTime, dayLabel };
}
