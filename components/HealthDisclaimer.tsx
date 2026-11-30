import { useTranslation } from 'react-i18next';
import { Text } from 'react-native';

import { useTheme } from '@/hooks/useTheme';

export function HealthDisclaimer({ className }: { className?: string }) {
  const theme = useTheme();
  const { t } = useTranslation();

  return (
    <Text
      className={className}
      style={{ color: theme.colors.text.secondary, fontSize: theme.typography.fontSize.xs }}
    >
      {t('common.healthDisclaimer')}
    </Text>
  );
}
