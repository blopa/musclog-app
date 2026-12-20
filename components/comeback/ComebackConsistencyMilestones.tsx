import { CheckCircle2, Circle } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { SkinBox } from '@/components/skin/SkinBox';
import { SectionLabel } from '@/components/theme/SectionLabel';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useTheme } from '@/hooks/useTheme';
import type { ComebackState } from '@/utils/comeback/comebackState';
import { comebackConsistency } from '@/utils/comeback/consistencyMilestones';

export function ComebackConsistencyMilestones({
  state,
  workouts,
  foodDays,
}: {
  state: ComebackState;
  workouts: number;
  foodDays: number;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { formatInteger } = useFormatAppNumber();
  const progress = comebackConsistency(state, { workouts, foodDays });

  const milestoneRow = (target: number, earned: boolean, label: string) => {
    const Icon = earned ? CheckCircle2 : Circle;
    return (
      <View
        key={target}
        className="flex-row items-center gap-2"
        accessibilityLabel={t(
          earned ? 'comeback.milestones.earned' : 'comeback.milestones.upcoming',
          { label }
        )}
      >
        <Icon
          size={theme.iconSize.sm}
          color={earned ? theme.colors.accent.primary : theme.colors.text.tertiary}
        />
        <Text
          className={
            earned ? 'text-sm font-semibold text-text-primary' : 'text-sm text-text-secondary'
          }
        >
          {label}
        </Text>
      </View>
    );
  };

  return (
    <View className="gap-2" testID="comeback-consistency-milestones">
      <SectionLabel>{t('comeback.milestones.title')}</SectionLabel>
      <SkinBox className="gap-3 rounded-control border border-border-light bg-bg-card p-3">
        <Text className="text-sm text-text-secondary">{t('comeback.milestones.body')}</Text>
        <Text className="text-base font-semibold tabular-nums text-text-primary">
          {t(
            progress.workout ? 'comeback.milestones.workoutTotal' : 'comeback.milestones.foodTotal',
            { total: formatInteger(progress.activityCount) }
          )}
        </Text>
        {progress.activityMilestones.map(({ target, earned }) =>
          milestoneRow(
            target,
            earned,
            progress.workout
              ? t('comeback.milestones.workoutGoal', { count: target })
              : t('comeback.milestones.foodGoal', { count: target })
          )
        )}
        {state.adaptive ? (
          <View className="gap-2 border-t border-border-light pt-3">
            <Text className="text-base font-semibold tabular-nums text-text-primary">
              {t('comeback.milestones.attendanceTotal', {
                total: formatInteger(progress.attendanceWeeks),
              })}
            </Text>
            {progress.weekMilestones.map(({ target, earned }) =>
              milestoneRow(target, earned, t('comeback.milestones.weekGoal', { count: target }))
            )}
            <Text className="text-xs text-text-secondary">
              {t('comeback.milestones.programProgress', {
                done: formatInteger(progress.programWeeks),
                total: formatInteger(progress.duration),
              })}
            </Text>
            <View
              className="h-2 flex-row overflow-hidden rounded-full bg-bg-tint"
              accessibilityRole="progressbar"
              accessibilityLabel={t('comeback.milestones.programProgress', {
                done: formatInteger(progress.programWeeks),
                total: formatInteger(progress.duration),
              })}
              accessibilityValue={{ min: 0, max: progress.duration, now: progress.programWeeks }}
            >
              <View
                className="rounded-full bg-accent-primary"
                style={{ flex: progress.programWeeks }}
              />
              <View style={{ flex: progress.duration - progress.programWeeks }} />
            </View>
          </View>
        ) : null}
      </SkinBox>
    </View>
  );
}
