import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { AiOutputNotice } from '@/components/ai/AiOutputNotice';
import { SkinBox } from '@/components/skin/SkinBox';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import { kgToDisplay } from '@/utils/unitConversion';
import { getWeightUnit } from '@/utils/units';
import type { PreparedWorkoutPlan } from '@/utils/workoutAI';

export function WorkoutPlanDraftReview({ plan }: { plan: PreparedWorkoutPlan }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { units } = useSettings();
  const { formatInteger } = useFormatAppNumber();

  return (
    <View className="gap-4 px-4 pb-6 pt-4">
      <Text
        className="font-bold"
        style={{ color: theme.colors.text.primary, fontSize: theme.typography.fontSize.lg }}
      >
        {plan.planName}
      </Text>
      <Text style={{ color: theme.colors.text.secondary, fontSize: theme.typography.fontSize.sm }}>
        {t('workouts.aiGeneration.reviewIntro')}
      </Text>
      <AiOutputNotice kind="plan" />
      {plan.templates.map(({ template }, templateIndex) => (
        <SkinBox
          key={`${template.name}-${templateIndex}`}
          className="gap-2 rounded-card p-4"
          style={{ backgroundColor: theme.colors.background.card }}
        >
          <Text
            className="font-semibold"
            style={{ color: theme.colors.text.primary, fontSize: theme.typography.fontSize.base }}
          >
            {template.name}
          </Text>
          {template.exercises.map((exercise, exerciseIndex) => (
            <View key={`${exercise.id}-${exerciseIndex}`} className="flex-row gap-3">
              <Text
                className="min-w-0 flex-1"
                style={{
                  color: theme.colors.text.secondary,
                  fontSize: theme.typography.fontSize.sm,
                }}
              >
                {exercise.label}
              </Text>
              <Text
                className="shrink-0"
                style={{
                  color: theme.colors.text.secondary,
                  fontSize: theme.typography.fontSize.sm,
                  fontVariant: ['tabular-nums'],
                }}
              >
                {exercise.weight
                  ? t('common.joinDot', {
                      first: `${formatInteger(exercise.sets)} × ${formatInteger(exercise.reps)}`,
                      second: `${formatInteger(Math.round(kgToDisplay(exercise.weight, units)))} ${getWeightUnit(units)}`,
                    })
                  : `${formatInteger(exercise.sets)} × ${formatInteger(exercise.reps)}`}
              </Text>
            </View>
          ))}
        </SkinBox>
      ))}
    </View>
  );
}
