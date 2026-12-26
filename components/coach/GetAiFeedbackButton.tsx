import { Sparkles } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';

import { useCoach } from '@/components/CoachContext';
import { Button } from '@/components/theme/Button';
import { useCoachFeedback } from '@/hooks/useCoachFeedback';
import { useSettings } from '@/hooks/useSettings';
import type { CoachFeedbackRequest } from '@/services/coachFeedback';

type GetAiFeedbackButtonProps = {
  request: CoachFeedbackRequest;
};

export function GetAiFeedbackButton({ request }: GetAiFeedbackButtonProps) {
  const { t } = useTranslation();
  const { isAiConfigured } = useSettings();
  const { openCoach } = useCoach();
  const { askCoach, isRequesting } = useCoachFeedback(() => openCoach());

  if (!isAiConfigured) {
    return null;
  }

  return (
    <Button
      label={t('coach.feedback.button')}
      icon={Sparkles}
      variant="outline"
      width="full"
      loading={isRequesting}
      onPress={() => askCoach(request)}
    />
  );
}
