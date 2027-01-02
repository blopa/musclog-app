import { Sunrise } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';

import { type PreparedChoice, PreparedChoiceSetting } from '@/components/settings/ChoiceSetting';
import { DAY_START_CHOICES } from '@/constants/dayStart';
import { SETTINGS } from '@/constants/settingDefinitions';
import { SettingsService } from '@/database/services/SettingsService';
import { useSettings } from '@/hooks/useSettings';

function formatDayStart(minutes: number, locale: string): string {
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  const date = new Date(2000, 0, 1, hours, mins);

  return new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit' }).format(date);
}

export function DayStartSetting() {
  const { i18n, t } = useTranslation();
  const { dayStartMinutes } = useSettings();
  const locale = i18n.resolvedLanguage ?? i18n.language;
  const label = (minutes: number) =>
    minutes === 0 ? t('settings.dayStart.midnight') : formatDayStart(minutes, locale);
  const options: PreparedChoice<string>[] = DAY_START_CHOICES.map((minutes) => ({
    value: String(minutes),
    icon: Sunrise,
    title: label(minutes),
  }));

  return (
    <PreparedChoiceSetting
      title={t('settings.dayStart.title')}
      popupSubtitle={t('settings.dayStart.description')}
      value={String(dayStartMinutes)}
      options={options}
      onChange={(value) => void SettingsService.set(SETTINGS.dayStartMinutes, Number(value))}
    />
  );
}
