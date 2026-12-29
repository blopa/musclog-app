import { Check, ClipboardCheck } from 'lucide-react-native';
import { Button } from 'platework/src/components/Button';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { useTheme } from '@/hooks/useTheme';

const SAVED_KEYS = {
  workoutPlan: 'coach.plan.savedWorkouts',
  mealPlan: 'coach.plan.savedMeals',
} as const;

type ChatPlanStatusProps = {
  kind: keyof typeof SAVED_KEYS;
  isDraft: boolean;
  onReview?: () => void;
};

export function ChatPlanStatus({ kind, isDraft, onReview }: ChatPlanStatusProps) {
  const { t } = useTranslation();
  const theme = useTheme();

  if (isDraft) {
    return (
      <View className="mt-2 self-start">
        <Button
          label={t('coach.plan.review')}
          icon={ClipboardCheck}
          variant="accent"
          size="sm"
          onPress={onReview}
        />
      </View>
    );
  }

  return (
    <View className="mt-2 flex-row items-center gap-2 px-1">
      <Check size={theme.iconSize.sm} color={theme.colors.accent.primary} />
      <Text className="text-sm text-text-secondary">{t(SAVED_KEYS[kind])}</Text>
    </View>
  );
}
