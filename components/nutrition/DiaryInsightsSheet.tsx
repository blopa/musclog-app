import { useTranslation } from 'react-i18next';

import { useCoach } from '@/components/CoachContext';
import { MealInsightsModal } from '@/components/modals/MealInsightsModal';
import { useCoachFeedback } from '@/hooks/useCoachFeedback';
import type { DiaryMeal } from '@/services/coachFeedback';
import { formatLocalCalendarDayIso } from '@/utils/calendarDate';

type DiaryInsightsSheetProps = {
  date: Date;
  meal?: DiaryMeal;
  onClose: () => void;
};

export function DiaryInsightsSheet({ date, meal, onClose }: DiaryInsightsSheetProps) {
  const { i18n } = useTranslation();
  const { openCoach } = useCoach();
  const { askCoach, isRequesting } = useCoachFeedback(() => {
    onClose();
    openCoach();
  });

  return (
    <MealInsightsModal
      visible
      onClose={onClose}
      subject={
        meal
          ? { kind: 'meal', mealType: meal.mealType }
          : {
              kind: 'day',
              date: new Intl.DateTimeFormat(i18n.resolvedLanguage ?? i18n.language, {
                weekday: 'long',
                month: 'short',
                day: 'numeric',
              }).format(date),
            }
      }
      isLoading={isRequesting}
      onSubmit={(userRemarks) =>
        askCoach({
          kind: 'diaryCritique',
          date: formatLocalCalendarDayIso(date),
          meal,
          userRemarks,
        })
      }
    />
  );
}
