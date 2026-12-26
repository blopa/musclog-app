import { useTranslation } from 'react-i18next';

import { useCoach } from '@/components/CoachContext';
import { MealInsightsModal } from '@/components/modals/MealInsightsModal';
import { useCoachFeedback } from '@/hooks/useCoachFeedback';
import { formatLocalCalendarDayIso } from '@/utils/calendarDate';

type DayInsightsSheetProps = {
  date: Date;
  onClose: () => void;
};

export function DayInsightsSheet({ date, onClose }: DayInsightsSheetProps) {
  const { i18n } = useTranslation();
  const { openCoach } = useCoach();
  const { requestFeedback, isRequesting } = useCoachFeedback();

  return (
    <MealInsightsModal
      visible
      onClose={onClose}
      subject={{
        kind: 'day',
        date: new Intl.DateTimeFormat(i18n.resolvedLanguage ?? i18n.language, {
          weekday: 'long',
          month: 'short',
          day: 'numeric',
        }).format(date),
      }}
      isLoading={isRequesting}
      onSubmit={async (userRemarks) => {
        const started = await requestFeedback({
          kind: 'dayCritique',
          date: formatLocalCalendarDayIso(date),
          userRemarks,
        });
        if (started) {
          onClose();
          openCoach();
        }
      }}
    />
  );
}
