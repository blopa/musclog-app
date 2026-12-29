import { CheckCircle, ChevronRight, Clock, Dumbbell, Tag } from 'lucide-react-native';
import { ChevronIndicator } from 'platework/src/components/ChevronIndicator';
import { SkinTag } from 'platework/src/components/SkinTag';
import { useDisplayFont } from 'platework/src/hooks/useDisplayFont';
import { usePlatedSkin } from 'platework/src/hooks/usePlatedSkin';
import { PlatedChip } from 'platework/src/skin/PlatedChip';
import { PlatedOptionCard, PlatedOptionTile } from 'platework/src/skin/PlatedOptionRow';
import { SkinSurface } from 'platework/src/skin/SkinSurface';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { useTheme } from '@/hooks/useTheme';

const FALLBACK_EXERCISE_IMAGE = require('../../assets/exercise-fallback.webp');

type PlatedWorkoutInfoProps = {
  title: string;
  typeLabel: string | null;
  exerciseCount: number;
};

export function PlatedWorkoutInfo({ title, typeLabel, exerciseCount }: PlatedWorkoutInfoProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { tones } = usePlatedSkin();
  const { ink } = tones.primary;
  const displayFont = useDisplayFont();

  return (
    <SkinSurface
      tone="primary"
      plate="lg"
      plateTone="pink"
      outline="strong"
      outlineColor={tones.dark.outline}
      tier="slab"
      seed="session-overview"
      radius={theme.borderRadius.card}
      faceClassName="gap-4 px-5 py-6"
      decor={[{ shape: 'sparks', tone: 'pink', anchor: 'topRight', x: 12, y: 8, size: 22 }]}
    >
      <Text
        accessibilityRole="header"
        className="pr-6 text-2xl font-bold"
        style={[{ color: ink }, displayFont]}
      >
        {title}
      </Text>
      <View className="flex-row flex-wrap gap-2 pb-1">
        {typeLabel ? <PlatedChip icon={Tag} label={typeLabel} tone="paper" /> : null}
        <PlatedChip icon={Clock} label={t('workout.inProgress')} tone="cyan" index={1} />
        <PlatedChip
          icon={Dumbbell}
          label={t('workout.exercises', { count: exerciseCount })}
          tone="yellow"
          index={2}
        />
      </View>
    </SkinSurface>
  );
}

type PlatedExerciseCardProps = {
  index: number;
  name: string;
  imageUrl: string;
  isCompleted: boolean;
  isSkipped: boolean;
  setsCompleted: number;
  totalSets: number;
  titleClassName: string;
  onPress?: () => void;
};

export function PlatedExerciseCard({
  index,
  name,
  imageUrl,
  isCompleted,
  isSkipped,
  setsCompleted,
  totalSets,
  titleClassName,
  onPress,
}: PlatedExerciseCardProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const displayFont = useDisplayFont();

  return (
    <PlatedOptionCard index={index} selected={false} dimmed={isSkipped} onPress={onPress}>
      {() => (
        <>
          <PlatedOptionTile
            index={index}
            imageUrl={imageUrl}
            fallbackSource={FALLBACK_EXERCISE_IMAGE}
          />
          <View className="min-w-0 flex-1 gap-2">
            <Text className={`text-base font-semibold ${titleClassName}`} style={displayFont}>
              {name}
            </Text>
            {isSkipped ? (
              <SkinTag
                label={t('workout.skipped')}
                tone="neutral"
                className="self-start rounded-tag px-2 py-0.5"
              />
            ) : (
              <View className="flex-row flex-wrap gap-1.5">
                {Array.from({ length: totalSets }).map((_, i) => (
                  <View
                    key={i}
                    className={`h-2.5 w-6 rounded-tag border border-text-primary ${
                      i < setsCompleted ? 'bg-accent-primary' : ''
                    }`}
                  />
                ))}
              </View>
            )}
          </View>
          {isCompleted ? (
            <CheckCircle size={theme.iconSize.lg} color={theme.colors.accent.primary} />
          ) : (
            <ChevronIndicator
              icon={ChevronRight}
              size={theme.iconSize.lg}
              color={theme.colors.text.secondary}
            />
          )}
        </>
      )}
    </PlatedOptionCard>
  );
}
