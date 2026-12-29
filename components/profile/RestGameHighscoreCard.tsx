import { Trophy } from 'lucide-react-native';
import { GenericCard } from 'platework/src/components/GenericCard';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useRestGameHighscore } from '@/hooks/useRestGameHighscore';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';

function RestGameHighscoreSummary() {
  const { t } = useTranslation();
  const theme = useTheme();
  const { formatInteger } = useFormatAppNumber();
  const highscore = useRestGameHighscore();

  return (
    <GenericCard variant="raised">
      <View className="flex-row items-center gap-3 p-4">
        <View
          className="h-10 w-10 items-center justify-center rounded-full"
          style={{ backgroundColor: theme.colors.tint.primary20 }}
        >
          <Trophy size={theme.iconSize.md} color={theme.colors.accent.primary} />
        </View>
        <View className="flex-1">
          <Text className="text-sm text-text-secondary">{t('profile.restGame.title')}</Text>
          <Text className="text-lg font-semibold tabular-nums text-text-primary">
            {highscore === null ? '–' : formatInteger(highscore)}
          </Text>
          <Text className="mt-0.5 text-xs text-text-secondary">
            {t('profile.restGame.description')}
          </Text>
        </View>
      </View>
    </GenericCard>
  );
}

export function RestGameHighscoreCard() {
  const { restGame } = useSettings();

  if (!restGame) {
    return null;
  }

  return (
    <View className="mb-6 px-4">
      <RestGameHighscoreSummary />
    </View>
  );
}
