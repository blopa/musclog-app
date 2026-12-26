import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import type { ConversationContext } from '@/constants/chat';
import { useSnackbar } from '@/context/SnackbarContext';
import { SettingsService } from '@/database/services/SettingsService';
import { AiService } from '@/services/AiService';
import { isCoachReplyBusy } from '@/services/coachReplyStore';
import { type CoachReplyJob, startCoachReply } from '@/services/coachReplyStream';
import { flushLoadingPaint } from '@/utils/flushLoadingPaint';
import { handleError } from '@/utils/handleError';

type FeedbackKind = 'mealCritique' | 'dayCritique' | 'workoutFeedback' | 'periodReview';

type WithoutRequestSettings<T> = T extends unknown ? Omit<T, 'aiConfig' | 'context'> : never;

export type CoachFeedbackRequest = WithoutRequestSettings<
  Extract<CoachReplyJob, { kind: FeedbackKind }>
>;

export function useCoachFeedback() {
  const { t } = useTranslation();
  const { showSnackbar } = useSnackbar();
  const [isRequesting, setIsRequesting] = useState(false);

  const requestFeedback = async (
    context: ConversationContext,
    request: CoachFeedbackRequest
  ): Promise<boolean> => {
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
      void startCoachReply({ ...request, aiConfig, context });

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
