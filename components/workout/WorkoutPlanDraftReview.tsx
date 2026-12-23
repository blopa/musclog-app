import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { AiOutputNotice } from '@/components/ai/AiOutputNotice';
import { PlanReview } from '@/components/planReview/PlanReview';
import { useTheme } from '@/hooks/useTheme';
import { editPlanTemplates, reviewWorkoutsFromTemplates } from '@/utils/planReview/templates';
import type { PreparedWorkoutPlan } from '@/utils/workoutAI';

type Props = {
  plan: PreparedWorkoutPlan;
  onChange: (plan: PreparedWorkoutPlan) => void;
  intro?: string;
  aiGenerated?: boolean;
};

export function WorkoutPlanDraftReview({ plan, onChange, intro, aiGenerated = true }: Props) {
  const { t } = useTranslation();
  const theme = useTheme();
  const workouts = reviewWorkoutsFromTemplates(plan.templates);

  return (
    <View className="gap-4 px-4 pb-6 pt-4">
      <Text
        className="font-bold"
        style={{ color: theme.colors.text.primary, fontSize: theme.typography.fontSize.xl }}
      >
        {plan.planName}
      </Text>
      <Text style={{ color: theme.colors.text.secondary, fontSize: theme.typography.fontSize.sm }}>
        {intro ?? t('workouts.aiGeneration.reviewIntro')}
      </Text>
      {aiGenerated ? <AiOutputNotice kind="plan" /> : null}
      <PlanReview
        workouts={workouts}
        onChange={(edit) =>
          onChange({ ...plan, templates: editPlanTemplates(plan.templates, edit) })
        }
      />
    </View>
  );
}
