import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { SupporterMark } from '@/components/supporter/SupporterMark';
import { useTheme } from '@/hooks/useTheme';

/** The heart and the word beside a supporter's name: never the colour or the shape alone. */
export function SupporterBadge() {
  const theme = useTheme();
  const { t } = useTranslation();

  return (
    <View
      accessible
      accessibilityLabel={t('supporter.badge.accessibility')}
      className="flex-row items-center gap-1.5 rounded-full py-1 pl-1 pr-3"
      style={{ backgroundColor: theme.colors.background.ink10 }}
    >
      <SupporterMark size={20} />
      <Text
        className="font-semibold"
        style={{ color: theme.colors.text.primary, fontSize: theme.typography.fontSize.xs }}
      >
        {t('supporter.badge.label')}
      </Text>
    </View>
  );
}
