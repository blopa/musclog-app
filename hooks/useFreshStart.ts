import { useCallback, useMemo } from 'react';

import { SETTINGS } from '@/constants/settingDefinitions';
import { useAppLock } from '@/context/AppLockContext';
import { useFoodDay } from '@/hooks/useFoodDay';
import { useLocalToday } from '@/hooks/useLocalToday';
import { useObservedSetting } from '@/hooks/useObservedSetting';
import { useSettings } from '@/hooks/useSettings';
import { useTableQuery } from '@/hooks/useTableQuery';
import { dismissFreshStart, joinFreshStart } from '@/services/freshStart';
import {
  type FreshStartDays,
  loadCurrentWeeklyGoal,
  loadFreshStartDays,
} from '@/services/freshStartData';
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
};

type SeasonData = { days: FreshStartDays; weeklyGoal: number | null };

const NO_DATA: SeasonData | null = null;
const COUNTED_TABLES = ['workout_logs', 'nutrition_logs', 'fasted_days', 'exercise_goals'] as const;

async function loadSeasonData(seasonYear: number, today: number): Promise<SeasonData> {
  const [days, weeklyGoal] = await Promise.all([
    loadFreshStartDays(seasonYear, new Date(today)),
    loadCurrentWeeklyGoal(),
  ]);

  return { days, weeklyGoal };
}

export function useFreshStart(): UseFreshStartResult {
  const today = useLocalToday();
  const { dayStartMinutes } = useFoodDay();
  const { value: state, isLoading: stateLoading } = useObservedSetting(
    SETTINGS.freshStartState,
    'freshStart.observeState'
  );
  const { trackingFocus, intuitiveEatingMode } = useSettings();
  const { isLocked, pending } = useAppLock();

  const window = useMemo(() => freshStartWindow(new Date(today)), [today]);
  const seasonYear = window?.seasonYear ?? null;

  const season = useTableQuery<SeasonData | null>({
    tables: COUNTED_TABLES,
    load: async () => (seasonYear === null ? NO_DATA : loadSeasonData(seasonYear, today)),
    empty: NO_DATA,
    scope: 'freshStart.loadSeason',
    key: `${seasonYear}:${today}:${dayStartMinutes}`,
    enabled: seasonYear !== null,
  });
  const days = season.data?.days;

  const workoutDayIsos = useMemo(() => days?.workoutDayIsos ?? [], [days]);
  const foodDayIsos = useMemo(() => days?.foodDayIsos ?? [], [days]);

  const habits = useMemo(
    () =>
      window && days
        ? assessHabits({ workoutDayIsos, foodDayIsos, seasonYear: window.seasonYear })
        : null,
    [window, days, workoutDayIsos, foodDayIsos]
  );

  const workoutLocked = isLocked('workout');
  const nutritionLocked = isLocked('nutrition');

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
    },
    [window]
  );

  const dismiss = useCallback(async () => {
    if (!window) {
      return;
    }

    await dismissFreshStart(window.seasonYear);
  }, [window]);

  const currentWeeklyGoal = view.kind === 'hidden' ? null : (season.data?.weeklyGoal ?? null);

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
      isLoading: stateLoading || season.isLoading,
      join,
      dismiss,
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
      season.isLoading,
      join,
      dismiss,
    ]
  );
}
