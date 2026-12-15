import { CheckCircle } from 'lucide-react-native';
import { createElement } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { CardStatRow } from '@/components/cards/CardStatRow';
import { PlatedBandCard } from '@/components/skin/PlatedBandCard';
import { Sticker, StickerPhoto } from '@/components/skin/Sticker';
import { useTheme } from '@/hooks/useTheme';
import type { getWeightUnitI18nKey } from '@/utils/units';
import type { getExerciseIconConfig } from '@/utils/workout';

const SUCCESS_ICON_SIZE = 112;

export function PlatedSuccessSticker() {
  return (
    <View className="mb-8 items-center">
      <Sticker size={SUCCESS_ICON_SIZE} tilt={-6}>
        {(ink) => <CheckCircle size={56} color={ink} strokeWidth={2.5} />}
      </Sticker>
    </View>
  );
}

type PlatedExerciseBandCardProps = {
  exerciseName: string;
  photo: { uri: string } | null;
  icon: ReturnType<typeof getExerciseIconConfig>['icon'];
  displayVolume: string;
  weightUnitKey: ReturnType<typeof getWeightUnitI18nKey>;
  setsCompleted: number;
};

export function PlatedExerciseBandCard({
  exerciseName,
  photo,
  icon,
  displayVolume,
  weightUnitKey,
  setsCompleted,
}: PlatedExerciseBandCardProps) {
  const theme = useTheme();
  const { t } = useTranslation();

  return (
    <View className="mb-8">
      <PlatedBandCard
        tone="cyan"
        title={exerciseName}
        leading={
          <Sticker size={theme.size[photo ? '14' : '10']} tone="paper" tilt={-4}>
            {(ink) =>
              photo ? (
                <StickerPhoto source={photo} />
              ) : (
                createElement(icon, { size: theme.iconSize.lg, color: ink })
              )
            }
          </Sticker>
        }
      >
        <CardStatRow
          stats={[
            {
              label: t('freeTraining.exerciseComplete.totalVolume'),
              value: `${displayVolume} ${t(weightUnitKey)}`,
            },
          ]}
        />
        <Text className="p-3 text-center text-sm font-semibold text-text-secondary">
          {t('freeTraining.exerciseComplete.setsCompleted', { count: setsCompleted })}
        </Text>
      </PlatedBandCard>
    </View>
  );
}
