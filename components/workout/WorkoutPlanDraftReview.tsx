import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { AiOutputNotice } from '@/components/ai/AiOutputNotice';
import { PlanReview } from '@/components/planReview/PlanReview';
import { useTheme } from '@/hooks/useTheme';
import {
  addPlanExercise,
  editPlanTemplates,
  reviewWorkoutsFromTemplates,
} from '@/utils/planReview/templates';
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
      <View className="gap-2">
        <Text
          className="font-bold"
          style={{ color: theme.colors.text.primary, fontSize: theme.typography.fontSize.xl }}
        >
          {plan.planName}
        </Text>
        {plan.description ? (
          <Text
            style={{ color: theme.colors.text.secondary, fontSize: theme.typography.fontSize.sm }}
          >
            {plan.description}
          </Text>
        ) : null}
      </View>
      <Text style={{ color: theme.colors.text.secondary, fontSize: theme.typography.fontSize.sm }}>
        {intro ?? t('workouts.aiGeneration.reviewIntro')}
      </Text>
      {aiGenerated ? <AiOutputNotice kind="plan" /> : null}
      <PlanReview
        workouts={workouts}
        onAdd={(target, exercise) =>
          onChange({ ...plan, templates: addPlanExercise(plan.templates, target, exercise) })
        }
        onEdit={(position, patch) =>
          onChange({ ...plan, templates: editPlanTemplates(plan.templates, position, patch) })
        }
      />
    </View>
  );
}
