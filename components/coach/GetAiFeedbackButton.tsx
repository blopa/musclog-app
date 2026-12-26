import { Sparkles } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';

import { useCoach } from '@/components/CoachContext';
import { Button } from '@/components/theme/Button';
import type { ConversationContext } from '@/constants/chat';
import { type CoachFeedbackRequest, useCoachFeedback } from '@/hooks/useCoachFeedback';
import { useSettings } from '@/hooks/useSettings';

type GetAiFeedbackButtonProps = {
  context: ConversationContext;
  request: CoachFeedbackRequest;
};

export function GetAiFeedbackButton({ context, request }: GetAiFeedbackButtonProps) {
  const { t } = useTranslation();
  const { isAiConfigured } = useSettings();
  const { openCoach } = useCoach();
  const { requestFeedback, isRequesting } = useCoachFeedback();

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
      onPress={async () => {
        if (await requestFeedback(context, request)) {
          openCoach();
        }
      }}
    />
  );
}
