import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import type { ConversationContext } from '@/constants/chat';
import { useSnackbar } from '@/context/SnackbarContext';
import { SettingsService } from '@/database/services/SettingsService';
import { AiService } from '@/services/AiService';
import { isCoachReplyBusy } from '@/services/coachReplyStore';
import { type CoachFeedbackJob, startCoachFeedback } from '@/services/coachReplyStream';
import { flushLoadingPaint } from '@/utils/flushLoadingPaint';
import { handleError } from '@/utils/handleError';

type WithoutRequestSettings<T> = T extends unknown ? Omit<T, 'aiConfig' | 'context'> : never;

export type CoachFeedbackRequest = WithoutRequestSettings<CoachFeedbackJob>;

function conversationContextFor(request: CoachFeedbackRequest): ConversationContext {
  switch (request.kind) {
    case 'mealCritique':
    case 'dayCritique':
      return 'nutrition';
    case 'workoutFeedback':
      return 'exercise';
    case 'periodReview':
      if (request.areas.training && request.areas.nutrition) {
        return 'general';
      }

      return request.areas.training ? 'exercise' : 'nutrition';
  }
}

export function useCoachFeedback() {
  const { t } = useTranslation();
  const { showSnackbar } = useSnackbar();
  const [isRequesting, setIsRequesting] = useState(false);

  const requestFeedback = async (request: CoachFeedbackRequest): Promise<boolean> => {
    const context = conversationContextFor(request);
    setIsRequesting(true);
    await flushLoadingPaint();
    try {
      const aiConfig = await AiService.getAiConfig();
      if (!aiConfig) {
        showSnackbar('error', t('ai.settings.notConfigured'));
        return false;
      }

      if (isCoachReplyBusy()) {
        showSnackbar('error', t('coach.errors.replyInProgress'));
        return false;
      }

      await SettingsService.setCoachConversationContext(context);
      await startCoachFeedback({ ...request, aiConfig, context });

      return true;
    } catch (error) {
      handleError(error, `coachFeedback.${request.kind}`, {
        snackbarMessage: t('coach.errors.feedbackFailed'),
      });

      return false;
    } finally {
      setIsRequesting(false);
    }
  };

  return { requestFeedback, isRequesting };
}
