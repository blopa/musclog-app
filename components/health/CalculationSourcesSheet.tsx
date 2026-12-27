import { ExternalLink } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Linking, Text, View } from 'react-native';

import { BottomPopUp } from '@/components/BottomPopUp';
import { CALCULATION_SOURCE_TOPICS } from '@/components/health/calculationSources';
import { ListRow } from '@/components/theme/ListRow';
import { useSnackbar } from '@/context/SnackbarContext';
import { useTheme } from '@/hooks/useTheme';

type CalculationSourcesSheetProps = {
  visible: boolean;
  onClose: () => void;
};

export function CalculationSourcesSheet({ visible, onClose }: CalculationSourcesSheetProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { showSnackbar } = useSnackbar();

  return (
    <BottomPopUp
      visible={visible}
      onClose={onClose}
      title={t('common.sources.title')}
      subtitle={t('common.sources.subtitle')}
    >
      <View className="gap-5 pb-2" testID="calculation-sources">
        {CALCULATION_SOURCE_TOPICS.map((topic) => (
          <View key={topic.id} className="gap-2">
            <Text className="text-sm font-semibold text-text-primary">{t(topic.titleKey)}</Text>
            {topic.sources.map((source) => (
              <ListRow
                key={source.url}
                title={source.cite}
                subtitle={source.title}
                trailing={
                  <ExternalLink size={theme.iconSize.sm} color={theme.colors.text.tertiary} />
                }
                onPress={() => {
                  Linking.openURL(source.url).catch(() =>
                    showSnackbar('error', t('settings.helpAndFeedback.openFailed'))
                  );
                }}
              />
            ))}
          </View>
        ))}
        <Text className="text-xs" style={{ color: theme.colors.text.secondary }}>
          {t('common.healthDisclaimer')}
        </Text>
      </View>
    </BottomPopUp>
  );
}
