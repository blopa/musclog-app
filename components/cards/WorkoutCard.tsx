import { differenceInCalendarDays, startOfDay } from 'date-fns';
import { Archive, ArchiveRestore, Clock, Dumbbell } from 'lucide-react-native';
import { Button } from 'platework/src/components/Button';
import { GenericCard } from 'platework/src/components/GenericCard';
import { MenuButton } from 'platework/src/components/MenuButton';
import { useDisplayFont } from 'platework/src/hooks/useDisplayFont';
import { Sticker } from 'platework/src/skin/Sticker';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { StartWorkoutButton } from '@/components/StartWorkoutButton';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useTheme } from '@/hooks/useTheme';
import { WORKOUT_ICON_MAP, type WorkoutIconName } from '@/utils/workoutIconUtils';

type FeaturedWorkoutCardProps = {
  name: string;
  lastCompleted?: string;
  lastCompletedTimestamp?: number;
  exerciseCount: number;
  duration?: string;
  icon?: string;
  onStart?: () => void;
  onPress?: () => void;
  onMore?: () => void;
  onArchive?: () => void;
  onUnarchive?: () => void;
  variant?: 'featured' | 'standard';
};

export function formatLastCompletedTimestamp(
  timestamp: number,
  t: (key: string, options?: Record<string, unknown>) => string,
  now: Date = new Date()
): string {
  const diffDays = differenceInCalendarDays(startOfDay(now), startOfDay(new Date(timestamp)));

  if (diffDays <= 0) {
    return t('common.today');
  } else if (diffDays === 1) {
    return t('common.yesterday');
  } else if (diffDays < 7) {
    return t('common.daysAgo', { count: diffDays });
  } else if (diffDays < 14) {
    return t('common.oneWeekAgo');
  } else if (diffDays < 30) {
    const weeks = Math.floor(diffDays / 7);
    return t('common.weeksAgo', { count: weeks });
  } else {
    const months = Math.floor(diffDays / 30);
    return t('common.monthsAgo', { count: months });
  }
}

export function WorkoutCard({
  name,
  lastCompleted,
  lastCompletedTimestamp,
  exerciseCount,
  duration,
  icon,
  onStart,
  onPress,
  onMore,
  onArchive,
  onUnarchive,
  variant = 'featured',
}: FeaturedWorkoutCardProps) {
  const theme = useTheme();
  const displayFont = useDisplayFont();
  const { t } = useTranslation();
  const { formatInteger } = useFormatAppNumber();
  const IconComponent =
    icon && Object.hasOwn(WORKOUT_ICON_MAP, icon)
      ? WORKOUT_ICON_MAP[icon as WorkoutIconName]
      : Dumbbell;

  const formatLastCompleted = (): string | undefined => {
    if (lastCompletedTimestamp) {
      return formatLastCompletedTimestamp(lastCompletedTimestamp, (key, options) =>
        options ? t(key, options) : t(key)
      );
    }

    return lastCompleted;
  };

  const formattedLastCompleted = formatLastCompleted();

  return (
    <GenericCard variant="flat">
      <View className="p-4">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={onPress ? t('workouts.previewWorkout', { name }) : undefined}
          disabled={!onPress}
          onPress={onPress}
          className="mb-3 flex-row items-center gap-3"
          testID="workout-card-preview"
        >
          <Sticker
            tone="primary"
            size={40}
            tilt={-3}
            flatClassName="h-10 w-10 items-center justify-center rounded-control"
            flatStyle={{ backgroundColor: theme.colors.background.tint }}
            flatInk={theme.colors.text.secondary}
          >
            {(ink) => <IconComponent size={theme.iconSize.md} color={ink} />}
          </Sticker>
          <View className="min-w-0 flex-1">
            <Text
              className="text-base font-semibold text-text-primary"
              style={displayFont}
              numberOfLines={2}
            >
              {name}
            </Text>
            <View className="mt-0.5 flex-row flex-wrap items-center gap-x-1.5">
              <Text className="text-sm tabular-nums text-text-secondary">
                {duration
                  ? t('common.joinDot', {
                      first: t('workouts.exerciseCountLabel', {
                        count: exerciseCount,
                        formattedCount: formatInteger(exerciseCount),
                      }),
                      second: duration,
                    })
                  : t('workouts.exerciseCountLabel', {
                      count: exerciseCount,
                      formattedCount: formatInteger(exerciseCount),
                    })}
              </Text>
              {formattedLastCompleted ? (
                <View className="flex-row items-center gap-1">
                  <Clock size={theme.iconSize.xs} color={theme.colors.accent.primary} />
                  <Text className="text-sm text-accent-primary">{formattedLastCompleted}</Text>
                </View>
              ) : null}
            </View>
          </View>
        </Pressable>

        {variant === 'featured' ? (
          <View className="flex-row gap-2">
            <StartWorkoutButton variant="primary" onPress={onStart} />
            <MenuButton
              accessibilityLabel={t('common.a11y.moreOptions')}
              size="sm"
              onPress={onMore}
              className="w-14"
            />
          </View>
        ) : (
          <View className="flex-row flex-wrap gap-2">
            {onUnarchive ? (
              <Button
                label={t('workouts.unarchive')}
                icon={ArchiveRestore}
                variant="secondary"
                size="sm"
                width="auto"
                onPress={onUnarchive}
              />
            ) : onArchive ? (
              <Button
                label={t('workouts.archive')}
                icon={Archive}
                variant="secondary"
                size="sm"
                width="auto"
                onPress={onArchive}
              />
            ) : null}
            <StartWorkoutButton variant="secondary" onPress={onStart} />
            <MenuButton
              accessibilityLabel={t('common.a11y.moreOptions')}
              size="sm"
              onPress={onMore}
              className="ml-auto w-14"
            />
          </View>
        )}
      </View>
    </GenericCard>
  );
}
