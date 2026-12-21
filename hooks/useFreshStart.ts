import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useRef } from 'react';

import { useAppLock } from '@/context/AppLockContext';
import { useComebackOffer } from '@/hooks/useComebackOffer';
import { useComebackState } from '@/hooks/useComebackState';
import { useFreshStartState } from '@/hooks/useFreshStartState';
import { useKeyedAsync } from '@/hooks/useKeyedAsync';
import { useLocalToday } from '@/hooks/useLocalToday';
import { useSettings } from '@/hooks/useSettings';
import { dismissFreshStart, joinFreshStart } from '@/services/freshStart';
import {
  type FreshStartDays,
  loadCurrentWeeklyGoal,
  loadFreshStartDays,
} from '@/services/freshStartData';
import { isComebackStalled } from '@/utils/comeback/lapse';
import { assessHabits, usualWeekdays } from '@/utils/freshStart/habits';
import { freshStartProgress } from '@/utils/freshStart/progress';
import { freshStartWindow } from '@/utils/freshStart/season';
import type {
  FreshStartCommitment,
  FreshStartHabits,
  FreshStartProgress,
  FreshStartState,
  FreshStartView,
  FreshStartWindow,
} from '@/utils/freshStart/types';
import { freshStartView } from '@/utils/freshStart/view';

export type UseFreshStartResult = {
  view: FreshStartView;
  progress: FreshStartProgress | null;
  habits: FreshStartHabits | null;
  state: FreshStartState;
  window: FreshStartWindow | null;
  usualWeekdays: number[];
  currentWeeklyGoal: number | null;
  workoutDayIsos: string[];
  foodDayIsos: string[];
  isLoading: boolean;
  join: (commitment: FreshStartCommitment) => Promise<void>;
  dismiss: () => Promise<void>;
  refresh: () => Promise<void>;
};

type DaysRequest = { seasonYear: number; today: number };

const NO_DAYS: FreshStartDays | null = null;
const NO_GOAL: number | null = null;

export function useFreshStart(): UseFreshStartResult {
  const today = useLocalToday();
  const { state, isLoading: stateLoading } = useFreshStartState();
  const { state: comebackState } = useComebackState();
  const { lapse } = useComebackOffer();
  const { trackingFocus, intuitiveEatingMode } = useSettings();
  const { isLocked, pending } = useAppLock();

  const window = useMemo(() => freshStartWindow(new Date(today)), [today]);
  const seasonYear = window?.seasonYear ?? null;

  const request = useMemo<DaysRequest | null>(
    () => (seasonYear === null ? null : { seasonYear, today }),
    [seasonYear, today]
  );

  const days = useKeyedAsync(
    request,
    (input: DaysRequest) => loadFreshStartDays(input.seasonYear, new Date(input.today)),
    NO_DAYS,
    { scope: 'freshStart.loadDays' }
  );
  const goal = useKeyedAsync(request, () => loadCurrentWeeklyGoal(), NO_GOAL, {
    scope: 'freshStart.loadGoal',
  });

  const { reload: reloadDays } = days;
  const { reload: reloadGoal } = goal;
  const focusedOnce = useRef(false);

  const refresh = useCallback(async () => {
    await Promise.all([reloadDays(), reloadGoal()]);
  }, [reloadDays, reloadGoal]);

  useFocusEffect(
    useCallback(() => {
      if (!focusedOnce.current) {
        focusedOnce.current = true;

        return;
      }

      void refresh();
    }, [refresh])
  );

  const workoutDayIsos = useMemo(() => days.value?.workoutDayIsos ?? [], [days.value]);
  const foodDayIsos = useMemo(() => days.value?.foodDayIsos ?? [], [days.value]);

  const habits = useMemo(
    () =>
      window && days.value
        ? assessHabits({ workoutDayIsos, foodDayIsos, seasonYear: window.seasonYear })
        : null,
    [window, days.value, workoutDayIsos, foodDayIsos]
  );

  const workoutLocked = isLocked('workout');
  const nutritionLocked = isLocked('nutrition');
  const comebackActive = comebackState.status === 'active';
  const comebackStalled = lapse ? isComebackStalled(comebackState, lapse, today) : false;

  const view = useMemo(
    () =>
      freshStartView({
        window,
        state,
        trackingFocus,
        intuitiveEating: intuitiveEatingMode,
        locks: { workout: workoutLocked, nutrition: nutritionLocked },
        lockPending: pending,
        habits,
        comeback: { active: comebackActive, stalled: comebackStalled },
      }),
    [
      window,
      state,
      trackingFocus,
      intuitiveEatingMode,
      workoutLocked,
      nutritionLocked,
      pending,
      habits,
      comebackActive,
      comebackStalled,
    ]
  );

  const progress = useMemo(
    () =>
      view.kind === 'joined' && window
        ? freshStartProgress({
            today: new Date(today),
            state,
            window,
            workoutDayIsos,
            foodDayIsos,
          })
        : null,
    [view.kind, window, today, state, workoutDayIsos, foodDayIsos]
  );

  const weekdays = useMemo(
    () => (habits ? usualWeekdays(workoutDayIsos, habits.training.suggestion) : []),
    [habits, workoutDayIsos]
  );

  const join = useCallback(
    async (commitment: FreshStartCommitment) => {
      if (!window) {
        return;
      }

      await joinFreshStart({ seasonYear: window.seasonYear, commitment });
      await refresh();
    },
    [window, refresh]
  );

  const dismiss = useCallback(async () => {
    if (!window) {
      return;
    }

    await dismissFreshStart(window.seasonYear);
    await refresh();
  }, [window, refresh]);

  const currentWeeklyGoal = view.kind === 'hidden' ? null : goal.value;

  return useMemo(
    () => ({
      view,
      progress,
      habits,
      state,
      window,
      usualWeekdays: weekdays,
      currentWeeklyGoal,
      workoutDayIsos,
      foodDayIsos,
      isLoading: stateLoading || days.isLoading,
      join,
      dismiss,
      refresh,
    }),
    [
      view,
      progress,
      habits,
      state,
      window,
      weekdays,
      currentWeeklyGoal,
      workoutDayIsos,
      foodDayIsos,
      stateLoading,
      days.isLoading,
      join,
      dismiss,
      refresh,
    ]
  );
}
