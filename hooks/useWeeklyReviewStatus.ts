import { Q } from '@nozbe/watermelondb';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { SETTINGS } from '@/constants/settingDefinitions';
import { database } from '@/database/database-instance';
import { waitForDbReady } from '@/database/dbReady';
import { NutritionGoalService } from '@/database/services/NutritionGoalService';
import { SettingsService } from '@/database/services/SettingsService';
import { WeeklyReviewService } from '@/database/services/WeeklyReviewService';
import { hasWeeklyActivity } from '@/utils/weeklyReviewEmptyState';
import { weeklyReviewPeriod } from '@/utils/weeklyReviewPeriod';

export type WeeklyReviewStatus = {
  ready: boolean;
  reviewed: boolean;
  next: number;
  start: number;
  end: number;
};

export async function weekHadActivity(start: number, end: number): Promise<boolean> {
  return hasWeeklyActivity(await WeeklyReviewService.weekActivity(start, end));
}

export function useWeeklyReviewStatus() {
  const [status, setStatus] = useState<WeeklyReviewStatus | null>(null);
  const reload = useCallback(async () => {
    await waitForDbReady();
    const [weekday, goal, intuitive, reviews] = await Promise.all([
      SettingsService.get(SETTINGS.reviewWeekday),
      NutritionGoalService.getCurrent(),
      SettingsService.getIntuitiveEatingMode(),
      WeeklyReviewService.history(),
    ]);
    const period = weeklyReviewPeriod(new Date(), weekday);
    const activity = await WeeklyReviewService.weekActivity(period.start, period.end);
    const hadWeek = hasWeeklyActivity(activity);
    const review = reviews.find(
      (row) => row.periodEnd === period.end && (row.nutritionGoalId ?? null) === (goal?.id ?? null)
    );
    const trainingDone =
      !activity.everWorkout ||
      reviews.some((row) => row.periodEnd === period.end && !!row.trainingReviewedAt);
    const reviewed = trainingDone && (!goal || intuitive || !!review?.nutritionReviewedAt);
    setStatus({
      ready: hadWeek && !reviewed,
      reviewed: hadWeek && reviewed,
      next: period.next,
      start: period.start,
      end: period.end,
    });
  }, []);
  useFocusEffect(
    useCallback(() => {
      reload().catch(() => setStatus(null));
    }, [reload])
  );
  useEffect(() => {
    let live = true;
    const subscriptions: { unsubscribe: () => void }[] = [];
    waitForDbReady()
      .then(() => {
        if (!live) {
          return;
        }

        for (const [table, columns] of [
          ['weekly_reviews', ['training_reviewed_at', 'nutrition_reviewed_at']],
          ['nutrition_goals', ['target_mode', 'effective_until']],
          ['settings', ['value']],
        ] as const) {
          subscriptions.push(
            database
              .get(table)
              .query(Q.where('deleted_at', Q.eq(null)))
              .observeWithColumns([...columns])
              .subscribe({
                next: () => {
                  reload().catch(() => setStatus(null));
                },
              })
          );
        }
      })
      .catch(() => {
        if (live) {
          setStatus(null);
        }
      });
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        reload().catch(() => setStatus(null));
      }
    });
    return () => {
      live = false;
      subscriptions.forEach((subscription) => subscription.unsubscribe());
      appState.remove();
    };
  }, [reload]);
  return status;
}
