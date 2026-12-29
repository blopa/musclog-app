import { Footprints, Zap } from 'lucide-react-native';
import { useDisplayFont } from 'platework/src/hooks/useDisplayFont';
import { SkinBox } from 'platework/src/skin/SkinBox';
import { Sticker } from 'platework/src/skin/Sticker';
import { tiltFor } from 'platework/src/theme/skin';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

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
  const displayFont = useDisplayFont();

  return (
    <SkinBox
      tone="info"
      className="flex-row items-center gap-4 rounded-card p-4"
      style={{ backgroundColor: theme.colors.background.tint }}
      testID="cardio-summary"
    >
      <Sticker
        size={theme.size['12']}
        tone="paper"
        tilt={tiltFor(0)}
        flatClassName="h-12 w-12 items-center justify-center rounded-full"
        flatStyle={{ backgroundColor: theme.colors.tint.primary10 }}
        flatInk={theme.colors.accent.primary}
      >
        {(ink) => <Icon size={theme.iconSize.lg} color={ink} />}
      </Sticker>
      <View className="flex-1 flex-row justify-between">
        <View>
          <Text className="text-xs font-semibold text-text-tertiary">{t('cardio.distance')}</Text>
          <Text className="text-2xl font-bold tabular-nums text-text-primary" style={displayFont}>
            {distance}
          </Text>
        </View>
        {pace ? (
          <View className="items-end">
            <Text className="text-xs font-semibold text-text-tertiary">{t('cardio.pace')}</Text>
            <Text className="text-2xl font-bold tabular-nums text-text-primary" style={displayFont}>
              {pace}
            </Text>
          </View>
        ) : null}
      </View>
    </SkinBox>
  );
}
