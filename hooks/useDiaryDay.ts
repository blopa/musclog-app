import { useKeyedState } from 'platework/src/hooks/useKeyedState';
import type { Dispatch, SetStateAction } from 'react';

import { useLocalToday } from '@/hooks/useLocalToday';
import {
  followTodayAfterRollover,
  localCalendarDayFromParam,
  localDayStartMs,
} from '@/utils/calendarDate';

type DiaryDayDeps = [
  dateParam: string | string[] | undefined,
  today: number,
  addFoodKey: string | undefined,
];

export function useDiaryDay({
  dateParam,
  addFoodKey,
}: {
  dateParam: DiaryDayDeps[0];
  addFoodKey: DiaryDayDeps[2];
}): [Date, Dispatch<SetStateAction<Date>>] {
  const today = useLocalToday();

  const [selectedDate, setSelectedDate] = useKeyedState<Date>(
    (previous) => {
      if (previous === undefined) {
        return localCalendarDayFromParam(dateParam);
      }

      const [previousDateParam, previousToday, previousAddFoodKey] = previous.deps as DiaryDayDeps;
      if (dateParam && dateParam !== previousDateParam) {
        return localCalendarDayFromParam(dateParam);
      }

      if (addFoodKey && addFoodKey !== previousAddFoodKey) {
        return localCalendarDayFromParam(undefined);
      }

      return (
        followTodayAfterRollover(localDayStartMs(previous.value), previousToday, today) ??
        previous.value
      );
    },
    [dateParam, today, addFoodKey]
  );

  return [selectedDate, setSelectedDate];
}
