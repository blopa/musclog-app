import { Trophy } from 'lucide-react-native';
import { createElement } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { PlatedBandCard } from '@/components/skin/PlatedBandCard';
import { PlatedChip } from '@/components/skin/PlatedChip';
import { PlatedStatStrip } from '@/components/skin/PlatedStatStrip';
import { Sticker } from '@/components/skin/Sticker';
import { SkeletonLoader } from '@/components/theme/SkeletonLoader';
import { useIsCramped } from '@/hooks/useIsCramped';
import { useTheme } from '@/hooks/useTheme';
import { LIST_CARD_TONES, tiltFor } from '@/utils/skin';
import type { WorkoutHistoryItem } from '@/utils/workoutHistory';

const STICKER_SIZE = 36;

type PlatedHistoryCardProps = {
  workout: WorkoutHistoryItem;
  index: number;
  onPress: () => void;
};

export function PlatedHistoryCard({ workout, index, onPress }: PlatedHistoryCardProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const isCramped = useIsCramped();
  const tone = LIST_CARD_TONES[index % LIST_CARD_TONES.length];

  return (
    <PlatedBandCard
      tone={tone}
      plateTone={tone}
      onPress={onPress}
      title={workout.name}
      subtitle={workout.date}
      leading={
        isCramped ? null : (
          <Sticker size={STICKER_SIZE} tone="paper" tilt={tiltFor(index)}>
            {(ink) => createElement(workout.icon, { size: theme.iconSize.md, color: ink })}
          </Sticker>
        )
      }
      trailing={
        workout.prCount ? (
          <PlatedChip
            icon={Trophy}
            tone="yellow"
            index={index + 1}
            label={
              workout.prCount === 1
                ? t('pastWorkoutHistory.prBadge.singular', { count: workout.prCount })
                : t('pastWorkoutHistory.prBadge.plural', { count: workout.prCount })
            }
          />
        ) : null
      }
    >
      <PlatedStatStrip stats={workout.stats} />
    </PlatedBandCard>
  );
}

export function PlatedHistoryCardSkeleton({ index }: { index: number }) {
  const theme = useTheme();
  const tone = LIST_CARD_TONES[index % LIST_CARD_TONES.length];

  return (
    <PlatedBandCard
      tone={tone}
      plateTone={tone}
      title=" "
      subtitle=" "
      leading={
        <SkeletonLoader
          width={STICKER_SIZE}
          height={STICKER_SIZE}
          borderRadius={theme.borderRadius.inner}
        />
      }
    >
      <View className="flex-row gap-2 px-2 py-3">
        {[1, 2, 3].map((stat) => (
          <View key={stat} className="flex-1 items-center gap-2">
            <SkeletonLoader width="60%" height={theme.size['3']} />
            <SkeletonLoader width="80%" height={theme.size['5']} />
          </View>
        ))}
      </View>
    </PlatedBandCard>
  );
}
