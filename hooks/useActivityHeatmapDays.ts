import { addDays } from 'date-fns';
import { useEffect, useState } from 'react';

import type { ActivityHeatmapSource } from '@/constants/settings';
import { ActivityHeatmapRepository } from '@/database/repositories/ActivityHeatmapRepository';
import { useFoodDay } from '@/hooks/useFoodDay';
import type { ActivityHeatmapDay } from '@/utils/activityHeatmap';
import { handleError } from '@/utils/handleError';

const NO_DAYS: ActivityHeatmapDay[] = [];

export function useActivityHeatmapDays(
  source: ActivityHeatmapSource,
  endDate: Date,
  weeks: number,
  { enabled = true }: { enabled?: boolean } = {}
): ActivityHeatmapDay[] {
  const [days, setDays] = useState<ActivityHeatmapDay[]>([]);
  const endMs = endDate.getTime();
  const { dayStartMinutes } = useFoodDay();

  useEffect(() => {
    if (!enabled) {
      return;
    }

    const end = new Date(endMs);
    const start = addDays(end, -(weeks + 1) * 7);
    const subscription = ActivityHeatmapRepository.observeDays(
      source,
      start,
      end,
      dayStartMinutes
    ).subscribe({
      next: setDays,
      error: (error) => handleError(error, `useActivityHeatmapDays.${source}`),
    });

    return () => subscription.unsubscribe();
  }, [source, endMs, weeks, enabled, dayStartMinutes]);

  return enabled ? days : NO_DAYS;
}
