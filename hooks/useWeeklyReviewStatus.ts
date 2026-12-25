import type { TrackingFocus } from '@/constants/trackingFocus';
import { waitForDbReady } from '@/database/dbReady';
import {
  WeeklyReviewService,
  type WeeklyReviewStatus,
} from '@/database/services/WeeklyReviewService';
import { useLocalToday } from '@/hooks/useLocalToday';
import { useTableQuery } from '@/hooks/useTableQuery';
import { hasWeeklyActivity } from '@/utils/weeklyReviewEmptyState';

const STATUS_TABLES = [
  'weekly_reviews',
  'nutrition_goals',
  'settings',
  'workout_logs',
  'nutrition_logs',
  'user_metrics',
] as const;

export async function weekHadActivity(
  start: number,
  end: number,
  focus: TrackingFocus
): Promise<boolean> {
  return hasWeeklyActivity(await WeeklyReviewService.weekActivity(start, end), focus);
}

export function useWeeklyReviewStatus(): WeeklyReviewStatus | null {
  const today = useLocalToday();
  const { data } = useTableQuery<WeeklyReviewStatus | null>({
    tables: STATUS_TABLES,
    load: async () => {
      await waitForDbReady();
      return WeeklyReviewService.loadStatus(new Date());
    },
    empty: null,
    scope: 'useWeeklyReviewStatus.load',
    key: String(today),
  });

  return data;
}
