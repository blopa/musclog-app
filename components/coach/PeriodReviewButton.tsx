import { Sparkles } from 'lucide-react-native';
import { Button } from 'platework/src/components/Button';
import { useTranslation } from 'react-i18next';
import { View, type ViewStyle } from 'react-native';

import { useCoach } from '@/components/CoachContext';
import { useCoachFeedback } from '@/hooks/useCoachFeedback';
import { useSettings } from '@/hooks/useSettings';
import type { PeriodReviewAreas } from '@/utils/periodReviewRange';

type PeriodReviewButtonProps = {
  startDate: string;
  endDate: string;
  areas: PeriodReviewAreas;
  style?: ViewStyle;
};

export function PeriodReviewButton({ startDate, endDate, areas, style }: PeriodReviewButtonProps) {
  const { t } = useTranslation();
  const { isAiConfigured } = useSettings();
  const { openCoach } = useCoach();
  const { askCoach, isRequesting } = useCoachFeedback(() => openCoach());

  if (!isAiConfigured || (!areas.training && !areas.nutrition)) {
    return null;
  }

  return (
    <View style={style}>
      <Button
        label={t('coach.feedback.button')}
        icon={Sparkles}
        variant="outline"
        width="full"
        loading={isRequesting}
        onPress={() => askCoach({ kind: 'periodReview', startDate, endDate, areas })}
      />
    </View>
  );
}
