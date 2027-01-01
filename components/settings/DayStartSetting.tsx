import { Sunrise } from 'lucide-react-native';
import { SettingsCard } from 'platework/src/components/SettingsCard';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { BottomPopUpMenu } from '@/components/BottomPopUpMenu';
import { SETTINGS } from '@/constants/settingDefinitions';
import { SettingsService } from '@/database/services/SettingsService';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import { DAY_START_CHOICES } from '@/utils/dayStart';

function formatDayStart(minutes: number, locale: string): string {
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  const date = new Date(2000, 0, 1, hours, mins);

  return new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit' }).format(date);
}

export function DayStartSetting() {
  const theme = useTheme();
  const { i18n, t } = useTranslation();
  const { dayStartMinutes } = useSettings();
  const [open, setOpen] = useState(false);
  const locale = i18n.resolvedLanguage ?? i18n.language;
  const label = (minutes: number) =>
    minutes === 0 ? t('settings.dayStart.midnight') : formatDayStart(minutes, locale);
  const title = t('settings.dayStart.title');

  return (
    <>
      <SettingsCard
        icon={<Sunrise size={theme.iconSize.xl} color={theme.colors.accent.primary} />}
        title={title}
        subtitle={label(dayStartMinutes)}
        onPress={() => setOpen(true)}
      />
      <BottomPopUpMenu
        visible={open}
        onClose={() => setOpen(false)}
        title={title}
        subtitle={t('settings.dayStart.description')}
        items={DAY_START_CHOICES.map((minutes) => ({
          icon: Sunrise,
          selected: minutes === dayStartMinutes,
          title: label(minutes),
          onPress: () => {
            setOpen(false);
            void SettingsService.set(SETTINGS.dayStartMinutes, minutes);
          },
        }))}
      />
    </>
  );
}
