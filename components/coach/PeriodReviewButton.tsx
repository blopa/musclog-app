import type { PeriodReviewAreas } from '@/utils/periodReviewRange';

import { GetAiFeedbackButton } from './GetAiFeedbackButton';

type PeriodReviewButtonProps = {
  startDate: string;
  endDate: string;
  areas: PeriodReviewAreas;
};

export function PeriodReviewButton({ startDate, endDate, areas }: PeriodReviewButtonProps) {
  return areas.training || areas.nutrition ? (
    <GetAiFeedbackButton request={{ kind: 'periodReview', startDate, endDate, areas }} />
  ) : null;
}
