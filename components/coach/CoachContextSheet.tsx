import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { BottomPopUp } from '@/components/BottomPopUp';
import { useTheme } from '@/hooks/useTheme';
import { formatLocalCalendarMonthDayShortIntl, parseLocalCalendarDate } from '@/utils/calendarDate';
import {
  type CoachContextCopyKey,
  type CoachContextReport,
  describeCoachContextSource,
} from '@/utils/coachContext/contextSources';

type CoachContextSheetProps = {
  visible: boolean;
  onClose: () => void;
  report: CoachContextReport | null;
};

export function CoachContextSheet({ visible, onClose, report }: CoachContextSheetProps) {
  const { t, i18n } = useTranslation();
  const theme = useTheme();
  const locale = i18n.resolvedLanguage ?? i18n.language;
  const translate = (key: CoachContextCopyKey, options?: Record<string, unknown>) =>
    t(key, options) as string;
  const formatDay = (isoDay: string) =>
    formatLocalCalendarMonthDayShortIntl(parseLocalCalendarDate(isoDay), locale);

  return (
    <BottomPopUp visible={visible} onClose={onClose} title={t('coach.contextInfo.title')}>
      {report ? (
        <View className="gap-3 pb-4">
          <Text style={{ color: theme.colors.text.secondary }}>{t('coach.contextInfo.intro')}</Text>
          {report.sources.map((source, index) => (
            <View key={`${source.kind}-${index}`} className="flex-row items-start gap-3">
              <View
                className="mt-2 h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: theme.colors.accent.primary }}
              />
              <Text className="min-w-0 flex-1" style={{ color: theme.colors.text.primary }}>
                {describeCoachContextSource(source, { t: translate, formatDay })}
              </Text>
            </View>
          ))}
          <Text className="text-sm" style={{ color: theme.colors.text.tertiary }}>
            {t(report.onDevice ? 'coach.contextInfo.onDevice' : 'coach.contextInfo.cloud')}
          </Text>
        </View>
      ) : null}
    </BottomPopUp>
  );
}
