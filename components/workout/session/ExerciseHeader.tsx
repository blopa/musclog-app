import { LinearGradient } from 'expo-linear-gradient';
import { Flame, NotebookPen, Repeat } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Image, ScrollView, Text, View } from 'react-native';

import { SkinPressable } from '@/components/skin/SkinBox';
import { Chip } from '@/components/theme/Chip';
import { useSurfaceColor } from '@/context/SurfaceColorContext';
import type Exercise from '@/database/models/Exercise';
import { useDisplayFont } from '@/hooks/useDisplayFont';
import { useExerciseImageSource } from '@/hooks/useExerciseImageSource';
import { useTheme } from '@/hooks/useTheme';
import {
  getExerciseTypeTranslationKey,
  getMuscleGroupTranslationKey,
} from '@/utils/exerciseTranslation';
import { isPlated } from '@/utils/skin';

import { hidesContentToTheRight } from './scrollOverflow';

const EDGE_FADE_WIDTH = 32;
const RETRO_ACTION_TONES = {
  warmup: { box: 'highlight', skin: 'yellow' },
  swap: { box: 'info', skin: 'cyan' },
  notes: { box: 'feature', skin: 'lilac' },
} as const;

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
  const theme = useTheme();
  const displayFont = useDisplayFont();
  const surface = useSurfaceColor();
  const [viewportWidth, setViewportWidth] = useState(0);
  const [contentWidth, setContentWidth] = useState(0);
  const [offsetX, setOffsetX] = useState(0);
  const moreToTheRight = hidesContentToTheRight(viewportWidth, contentWidth, offsetX);
  const chips: {
    action: SessionExerciseAction;
    label: string;
    icon: typeof Flame;
    enabled: boolean;
  }[] = [
    {
      action: 'warmup',
      label: t(warmup === 'remove' ? 'trainingFlow.removeWarmups' : 'trainingFlow.actions.warmup'),
      icon: Flame,
      enabled: warmup != null,
    },
    { action: 'swap', label: t('trainingFlow.actions.swap'), icon: Repeat, enabled: canSwap },
    { action: 'notes', label: t('trainingFlow.actions.notes'), icon: NotebookPen, enabled: true },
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
        {chips.map(({ action, label, icon: Icon, enabled }) => {
          const isDisabled = disabled || !enabled;
          if (isPlated(theme.skin)) {
            const tone = RETRO_ACTION_TONES[action];
            const ink = theme.skin.tones[tone.skin].ink;
            return (
              <SkinPressable
                key={action}
                tone={tone.box}
                accessibilityRole="button"
                accessibilityState={{ disabled: !!isDisabled }}
                disabled={isDisabled}
                onPress={() => onAction(action)}
                className="min-h-11 flex-row items-center justify-center gap-1.5 px-3"
                style={isDisabled ? { opacity: 0.5 } : undefined}
              >
                <Icon size={theme.iconSize.sm} color={ink} />
                <Text className="text-sm font-semibold" style={[displayFont, { color: ink }]}>
                  {label}
                </Text>
              </SkinPressable>
            );
          }

          return (
            <Chip
              key={action}
              variant="solid"
              role="button"
              icon={Icon}
              label={label}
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
