import { AlertCircle } from 'lucide-react-native';
import { SkinBox } from 'platework/src/skin/SkinBox';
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
  description?: string;
  subtitle?: string;
  notices?: string[];
  aiGenerated?: boolean;
  markSuggestedWeights?: boolean;
};

export function WorkoutPlanDraftReview({
  plan,
  onChange,
  intro,
  description,
  subtitle,
  notices,
  aiGenerated = true,
  markSuggestedWeights,
}: Props) {
  const { t } = useTranslation();
  const theme = useTheme();
  const workouts = reviewWorkoutsFromTemplates(plan.templates);

  return (
    <View className="gap-4 px-4 pb-6 pt-4">
      <View className="gap-1">
        <Text
          className="font-bold"
          style={{ color: theme.colors.text.primary, fontSize: theme.typography.fontSize.xl }}
        >
          {plan.planName}
        </Text>
        {description ? (
          <Text
            style={{ color: theme.colors.text.secondary, fontSize: theme.typography.fontSize.sm }}
          >
            {description}
          </Text>
        ) : null}
        {subtitle ? (
          <Text
            style={{ color: theme.colors.text.tertiary, fontSize: theme.typography.fontSize.sm }}
          >
            {subtitle}
          </Text>
        ) : null}
      </View>
      <Text style={{ color: theme.colors.text.secondary, fontSize: theme.typography.fontSize.sm }}>
        {intro ?? t('workouts.aiGeneration.reviewIntro')}
      </Text>
      {aiGenerated ? <AiOutputNotice kind="plan" /> : null}
      <PlanReview
        workouts={workouts}
        markSuggestedWeights={markSuggestedWeights}
        onChange={(edit) =>
          onChange({ ...plan, templates: editPlanTemplates(plan.templates, edit) })
        }
      />
      {notices && notices.length > 0 ? (
        <SkinBox className="flex-row items-start gap-3 rounded-card border border-border-light bg-bg-card p-4">
          <AlertCircle size={theme.iconSize.md} color={theme.colors.status.warning} />
          <View className="min-w-0 flex-1 gap-2">
            {notices.map((notice) => (
              <Text key={notice} className="text-sm text-text-primary">
                {notice}
              </Text>
            ))}
          </View>
        </SkinBox>
      ) : null}
    </View>
  );
}
