import type { Locale } from 'date-fns';
import { useEffect, useState } from 'react';

import type { VolumeTrend } from '@/utils/volumeTrend';
import { calculateExerciseVolumeTrend } from '@/utils/workoutDetail';

export function useExerciseVolumeTrend(
  workoutLogId: string | undefined,
  exerciseId: string | null,
  locale: Locale
): VolumeTrend | null {
  const [result, setResult] = useState<{ key: string; trend: VolumeTrend } | null>(null);
  const key = workoutLogId && exerciseId ? `${workoutLogId}:${exerciseId}` : null;

  useEffect(() => {
    if (!workoutLogId || !exerciseId || !key) {
      return;
    }

    let live = true;
    calculateExerciseVolumeTrend(workoutLogId, exerciseId, locale)
      .then((trend) => {
        if (live) {
          setResult({ key, trend });
        }
      })
      .catch((err) => console.warn('[useExerciseVolumeTrend] exercise trend error:', err));

    return () => {
      live = false;
    };
  }, [workoutLogId, exerciseId, locale, key]);

  return key !== null && result?.key === key ? result.trend : null;
}
