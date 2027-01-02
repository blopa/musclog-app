import { useCallback, useEffect, useState } from 'react';

import { FastedDayRepository } from '@/database/repositories/FastedDayRepository';
import { utcDayKeyFromLocalDate } from '@/utils/calendarDate';
import { foodToday, isFoodDayEvening } from '@/utils/foodDay';
import { handleError } from '@/utils/handleError';

const FASTING_DAY_TODAY_MIN_HOUR = 20;

type UseFastingDayParams = {
  enabled: boolean;
  selectedDate: Date;
  hasLoggedFoodOnSelectedDay: boolean;
};

type UseFastingDayResult = {
  confirmVisible: boolean;
  fastingLoading: boolean;
  isFastedDayView: boolean;
  showFastingMarkPrompt: boolean;
  canMarkFastingDay: boolean;
  openConfirm: () => void;
  closeConfirm: () => void;
  markFastedDay: () => Promise<void>;
  unmarkFastedDay: () => Promise<void>;
};

export function useFastingDay({
  enabled,
  selectedDate,
  hasLoggedFoodOnSelectedDay,
}: UseFastingDayParams): UseFastingDayResult {
  const [resolved, setResolved] = useState<{ dayKey: number; fasted: boolean } | null>(null);
  const [confirmVisible, setConfirmVisible] = useState(false);
  const [fastingLoading, setFastingLoading] = useState(false);

  const selectedDayKey = utcDayKeyFromLocalDate(selectedDate);

  useEffect(() => {
    if (!enabled) {
      return;
    }

    let cancelled = false;
    FastedDayRepository.isFasted(selectedDate)
      .then((fasted) => {
        if (!cancelled) {
          setResolved({ dayKey: selectedDayKey, fasted });
        }
      })
      .catch((error) => {
        if (!cancelled) {
          setResolved({ dayKey: selectedDayKey, fasted: false });
        }

        handleError(error, 'food.loadFastedDay');
      });

    return () => {
      cancelled = true;
    };
  }, [enabled, selectedDate, selectedDayKey, hasLoggedFoodOnSelectedDay]);

  const markFastedDay = useCallback(async () => {
    setFastingLoading(true);
    try {
      await FastedDayRepository.markFasted(selectedDate);
      setResolved({ dayKey: utcDayKeyFromLocalDate(selectedDate), fasted: true });
    } catch (error) {
      handleError(error, 'food.markFastedDay');
    } finally {
      setFastingLoading(false);
      setConfirmVisible(false);
    }
  }, [selectedDate]);

  const unmarkFastedDay = useCallback(async () => {
    setFastingLoading(true);
    try {
      await FastedDayRepository.unmarkFasted(selectedDate);
      setResolved({ dayKey: utcDayKeyFromLocalDate(selectedDate), fasted: false });
    } catch (error) {
      handleError(error, 'food.unmarkFastedDay');
    } finally {
      setFastingLoading(false);
    }
  }, [selectedDate]);

  const isSelectedDayFasted =
    enabled && resolved?.dayKey === selectedDayKey ? resolved.fasted : null;

  const now = new Date();
  const todayKey = utcDayKeyFromLocalDate(foodToday(now));
  const isPastDay = selectedDayKey < todayKey;
  const isToday = selectedDayKey === todayKey;
  const isTodayEvening = isToday && isFoodDayEvening(now, FASTING_DAY_TODAY_MIN_HOUR);
  // The unsolicited card waits until evening, but an explicit menu action can mark today earlier.
  const canMarkFastingDay =
    enabled &&
    !hasLoggedFoodOnSelectedDay &&
    isSelectedDayFasted === false &&
    (isPastDay || isToday);

  return {
    confirmVisible,
    fastingLoading,
    isFastedDayView: enabled && !hasLoggedFoodOnSelectedDay && isSelectedDayFasted === true,
    canMarkFastingDay,
    showFastingMarkPrompt: canMarkFastingDay && (isPastDay || isTodayEvening),
    openConfirm: () => setConfirmVisible(true),
    closeConfirm: () => setConfirmVisible(false),
    markFastedDay,
    unmarkFastedDay,
  };
}
