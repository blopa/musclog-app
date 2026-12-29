import { LinearGradient } from 'expo-linear-gradient';
import { Flame, NotebookPen, Repeat } from 'lucide-react-native';
import { Chip } from 'platework/src/components/Chip';
import { useSurfaceColor } from 'platework/src/context/SurfaceColorContext';
import type { ToneName } from 'platework/src/theme/skin';
import { hidesContentToTheRight } from 'platework/src/utils/scrollOverflow';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Image, ScrollView, View } from 'react-native';

import type Exercise from '@/database/models/Exercise';
import { useExerciseImageSource } from '@/hooks/useExerciseImageSource';
import { useTheme } from '@/hooks/useTheme';
import {
  getExerciseTypeTranslationKey,
  getMuscleGroupTranslationKey,
} from '@/utils/exerciseTranslation';

const EDGE_FADE_WIDTH = 32;

export type SessionExerciseAction = 'warmup' | 'swap' | 'notes';

export function useExerciseCategory(exercise: Exercise | undefined) {
  const { t } = useTranslation();
  if (!exercise) {
    return '';
  }

  const parts: string[] = [];
  if (exercise.muscleGroup) {
    parts.push(t(getMuscleGroupTranslationKey(exercise.muscleGroup)));
  }

  if (exercise.equipmentType) {
    parts.push(t(getExerciseTypeTranslationKey(exercise.equipmentType)));
  }

  return parts.length
    ? parts.reduce((first, second) => t('common.joinBullet', { first, second }))
    : '';
}

export function ExerciseThumbnail({ exercise, size = 52 }: { exercise: Exercise; size?: number }) {
  const theme = useTheme();
  const source = useExerciseImageSource(exercise.imageUrl);
  return (
    <Image
      source={source}
      accessibilityIgnoresInvertColors
      style={{
        width: size,
        height: size,
        borderRadius: theme.borderRadius.md,
        backgroundColor: theme.colors.background.cardElevated,
      }}
    />
  );
}

export function ExerciseActionChips({
  warmup,
  onAction,
  disabled,
  canSwap,
}: {
  warmup: 'add' | 'remove' | null;
  onAction: (action: SessionExerciseAction) => void;
  disabled?: boolean;
  canSwap: boolean;
}) {
  const { t } = useTranslation();
  const surface = useSurfaceColor();
  const [viewportWidth, setViewportWidth] = useState(0);
  const [contentWidth, setContentWidth] = useState(0);
  const [offsetX, setOffsetX] = useState(0);
  const moreToTheRight = hidesContentToTheRight(viewportWidth, contentWidth, offsetX);
  const chips: {
    action: SessionExerciseAction;
    label: string;
    icon: typeof Flame;
    platedTone: Exclude<ToneName, 'dark'>;
    enabled: boolean;
  }[] = [
    {
      action: 'warmup',
      label: t(warmup === 'remove' ? 'trainingFlow.removeWarmups' : 'trainingFlow.actions.warmup'),
      icon: Flame,
      platedTone: 'yellow',
      enabled: warmup != null,
    },
    {
      action: 'swap',
      label: t('trainingFlow.actions.swap'),
      icon: Repeat,
      platedTone: 'cyan',
      enabled: canSwap,
    },
    {
      action: 'notes',
      label: t('trainingFlow.actions.notes'),
      icon: NotebookPen,
      platedTone: 'lilac',
      enabled: true,
    },
  ];
  return (
    <View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 8 }}
        style={{ flexGrow: 0 }}
        onLayout={(event) => setViewportWidth(event.nativeEvent.layout.width)}
        onContentSizeChange={(width) => setContentWidth(width)}
        onScroll={(event) => setOffsetX(event.nativeEvent.contentOffset.x)}
        scrollEventThrottle={32}
      >
        {chips.map(({ action, label, icon: Icon, platedTone, enabled }) => {
          const isDisabled = disabled || !enabled;

          return (
            <Chip
              key={action}
              variant="solid"
              role="button"
              icon={Icon}
              label={label}
              platedTone={platedTone}
              disabled={isDisabled}
              onPress={() => onAction(action)}
            />
          );
        })}
      </ScrollView>
      {moreToTheRight ? (
        <LinearGradient
          pointerEvents="none"
          colors={['transparent', surface]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={{ position: 'absolute', top: 0, right: 0, bottom: 0, width: EDGE_FADE_WIDTH }}
          testID="exercise-actions-more"
        />
      ) : null}
    </View>
  );
}
