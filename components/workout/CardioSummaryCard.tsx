import { Footprints, Zap } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { SkinBox } from '@/components/skin/SkinBox';
import { useTheme } from '@/hooks/useTheme';
import type { CardioActivity } from '@/utils/cardioEnergy';

type CardioSummaryCardProps = {
  activity: CardioActivity;
  distance: string;
  pace: string | null;
};

export function CardioSummaryCard({ activity, distance, pace }: CardioSummaryCardProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const Icon = activity === 'run' ? Zap : Footprints;

  return (
    <SkinBox
      className="flex-row items-center gap-4 rounded-card p-4"
      style={{ backgroundColor: theme.colors.background.ink5 }}
      testID="cardio-summary"
    >
      <View
        className="h-12 w-12 items-center justify-center rounded-full"
        style={{ backgroundColor: theme.colors.accent.primary10 }}
      >
        <Icon size={theme.iconSize.lg} color={theme.colors.accent.primary} />
      </View>
      <View className="flex-1 flex-row justify-between">
        <View>
          <Text className="text-xs font-semibold text-text-tertiary">{t('cardio.distance')}</Text>
          <Text className="text-2xl font-bold tabular-nums text-text-primary">{distance}</Text>
        </View>
        {pace ? (
          <View className="items-end">
            <Text className="text-xs font-semibold text-text-tertiary">{t('cardio.pace')}</Text>
            <Text className="text-2xl font-bold tabular-nums text-text-primary">{pace}</Text>
          </View>
        ) : null}
      </View>
    </SkinBox>
  );
}
