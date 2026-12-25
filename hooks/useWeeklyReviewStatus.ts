import { Q } from '@nozbe/watermelondb';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';

import type { TrackingFocus } from '@/constants/trackingFocus';
import { database } from '@/database/database-instance';
import { waitForDbReady } from '@/database/dbReady';
import {
  WeeklyReviewService,
  type WeeklyReviewStatus,
} from '@/database/services/WeeklyReviewService';
import { handleError } from '@/utils/handleError';
import { keepIfEqual } from '@/utils/keepIfEqual';
import { hasWeeklyActivity } from '@/utils/weeklyReviewEmptyState';

export async function weekHadActivity(
  start: number,
  end: number,
  focus: TrackingFocus
): Promise<boolean> {
  return hasWeeklyActivity(await WeeklyReviewService.weekActivity(start, end), focus);
}

export function useWeeklyReviewStatus() {
  const [status, setStatus] = useState<WeeklyReviewStatus | null>(null);
  const reload = useCallback(async () => {
    await waitForDbReady();
    const next = await WeeklyReviewService.loadStatus(new Date());
    setStatus((previous) => keepIfEqual(previous, next));
  }, []);
  const refresh = useCallback(() => {
    reload().catch((error) => {
      handleError(error, 'useWeeklyReviewStatus.load', { showSnackbar: false });
      setStatus(null);
    });
  }, [reload]);
  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh])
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
                  refresh();
                },
              })
          );
        }
      })
      .catch((error) => {
        handleError(error, 'useWeeklyReviewStatus.subscribe', { showSnackbar: false });
        if (live) {
          setStatus(null);
        }
      });
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        refresh();
      }
    });
    return () => {
      live = false;
      subscriptions.forEach((subscription) => subscription.unsubscribe());
      appState.remove();
    };
  }, [refresh]);
  return status;
}
