import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useSnackbar } from '@/context/SnackbarContext';
import { AiService } from '@/services/AiService';
import type { CoachFeedbackRequest } from '@/services/coachFeedback';
import { isCoachReplyBusy } from '@/services/coachReplyStore';
import { startCoachFeedback } from '@/services/coachReplyStream';
import { flushLoadingPaint } from '@/utils/flushLoadingPaint';
import { handleError } from '@/utils/handleError';

export function useCoachFeedback(showCoach: () => void) {
  const { t } = useTranslation();
  const { showSnackbar } = useSnackbar();
  const [isRequesting, setIsRequesting] = useState(false);

  const askCoach = async (request: CoachFeedbackRequest): Promise<void> => {
    setIsRequesting(true);
    await flushLoadingPaint();
    try {
      const aiConfig = await AiService.getAiConfig();
      if (!aiConfig) {
        showSnackbar('error', t('ai.settings.notConfigured'));
        return;
      }

      if (isCoachReplyBusy()) {
        showSnackbar('error', t('coach.errors.replyInProgress'));
        return;
      }

      await startCoachFeedback(request, aiConfig);
      showCoach();
    } catch (error) {
      handleError(error, `coachFeedback.${request.kind}`, {
        snackbarMessage: t('coach.errors.feedbackFailed'),
      });
    } finally {
      setIsRequesting(false);
    }
  };

  return { askCoach, isRequesting };
}
