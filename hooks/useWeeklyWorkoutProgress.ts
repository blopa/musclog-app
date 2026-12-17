import { Q } from '@nozbe/watermelondb';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { database } from '@/database';
import type ExerciseGoal from '@/database/models/ExerciseGoal';
import type WorkoutLog from '@/database/models/WorkoutLog';
import { ExerciseGoalService } from '@/database/services/ExerciseGoalService';
import { WorkoutService } from '@/database/services/WorkoutService';
import { localDayStartMs } from '@/utils/calendarDate';
import { handleError } from '@/utils/handleError';

type WeeklyWorkoutProgress = {
  workoutsThisWeek: number;
  weeklyGoal: number | null;
  isLoading: boolean;
};

type UseWeeklyWorkoutProgressParams = {
  date?: Date;
  visible?: boolean;
};

export function useWeeklyWorkoutProgress({
  date,
  visible = true,
}: UseWeeklyWorkoutProgressParams = {}): WeeklyWorkoutProgress {
  const [progress, setProgress] = useState<WeeklyWorkoutProgress>({
    workoutsThisWeek: 0,
    weeklyGoal: null,
    isLoading: true,
  });

  const dayKey = localDayStartMs(date ?? new Date());

  const loadProgress = useCallback(async () => {
    try {
      const progressDate = new Date(dayKey);
      const [workoutsThisWeek, consistencyGoal] = await Promise.all([
        WorkoutService.getRollingWeeklyCompletedWorkoutCount(progressDate),
        ExerciseGoalService.getActiveConsistencyGoal(),
      ]);

      const weeklyGoal = consistencyGoal?.targetSessionsPerWeek ?? null;
      setProgress((prev) =>
        prev.workoutsThisWeek === workoutsThisWeek &&
        prev.weeklyGoal === weeklyGoal &&
        !prev.isLoading
          ? prev
          : {
              workoutsThisWeek,
              weeklyGoal,
              isLoading: false,
            }
      );
    } catch (error) {
      handleError(error, 'useWeeklyWorkoutProgress.loadProgress');
      console.error('Error loading weekly workout progress:', error);
      setProgress((prev) => (prev.isLoading ? { ...prev, isLoading: false } : prev));
    }
  }, [dayKey]);

  useEffect(() => {
    if (!visible) {
      return;
    }

    const timer = setTimeout(() => {
      void loadProgress();
    }, 0);

    return () => clearTimeout(timer);
  }, [loadProgress, visible]);

  useEffect(() => {
    if (!visible) {
      return;
    }

    let debounceTimer: ReturnType<typeof setTimeout> | null = null;
    const scheduleReload = () => {
      if (debounceTimer) {
        clearTimeout(debounceTimer);
      }

      debounceTimer = setTimeout(() => {
        void loadProgress();
      }, 250);
    };

    const subscriptions = [
      database
        .get<WorkoutLog>('workout_logs')
        .query(Q.where('completed_at', Q.notEq(null)), Q.where('deleted_at', Q.eq(null)))
        .observe()
        .subscribe({
          next: scheduleReload,
          error: (err: Error) => console.error('useWeeklyWorkoutProgress workouts error:', err),
        }),
      database
        .get<ExerciseGoal>('exercise_goals')
        .query(Q.where('goal_type', 'consistency'), Q.where('deleted_at', Q.eq(null)))
        .observe()
        .subscribe({
          next: scheduleReload,
          error: (err: Error) => console.error('useWeeklyWorkoutProgress goals error:', err),
        }),
    ];

    return () => {
      for (const subscription of subscriptions) {
        subscription.unsubscribe();
      }

      if (debounceTimer) {
        clearTimeout(debounceTimer);
      }
    };
  }, [loadProgress, visible]);

  return useMemo(() => progress, [progress]);
}
