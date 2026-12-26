import type { ConversationContext } from '@/constants/chat';
import type { PeriodReviewAreas } from '@/utils/periodReviewRange';

import { GetAiFeedbackButton } from './GetAiFeedbackButton';

type PeriodReviewButtonProps = {
  startDate: string;
  endDate: string;
  areas: PeriodReviewAreas;
};

function reviewContext({ training, nutrition }: PeriodReviewAreas): ConversationContext {
  if (training && nutrition) {
    return 'general';
  }

  return training ? 'exercise' : 'nutrition';
}

export function PeriodReviewButton({ startDate, endDate, areas }: PeriodReviewButtonProps) {
  return areas.training || areas.nutrition ? (
    <GetAiFeedbackButton
      context={reviewContext(areas)}
      request={{ kind: 'periodReview', startDate, endDate, areas }}
    />
  ) : null;
}
