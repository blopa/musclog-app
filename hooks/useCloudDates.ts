import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

export function useCloudDates() {
  const { i18n } = useTranslation();
  const locale = i18n.resolvedLanguage ?? i18n.language;

  return useMemo(() => {
    const moment = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' });
    const day = new Intl.DateTimeFormat(locale, { dateStyle: 'medium' });
    const utcDay = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' });

    return {
      formatMoment: (at: number): string => moment.format(at),
      formatDay: (at: number): string => day.format(at),
      formatUtcDay: (isoDay: string): string => utcDay.format(Date.parse(isoDay)),
    };
  }, [locale]);
}
