import convert from 'convert';
import { useEffect, useState } from 'react';

import { NutritionService } from '@/database/services/NutritionService';
import { UserMetricService } from '@/database/services/UserMetricService';
import { localDayKeyPlusCalendarDays, localDayStartMs } from '@/utils/calendarDate';

export type FuelingStatus = 'low' | 'optimal' | 'loading';

/**
 * Hook to evaluate if the user has consumed enough carbohydrates to fuel their current workout.
 * Based on ACSM/ISSN Consensus Guideline: 1-4g carbs/kg 1-4 hours prior to workout.
 */
export function useWorkoutFueling(workoutStartTime?: number) {
  const [status, setStatus] = useState<FuelingStatus>('loading');
  const [totalCarbs, setTotalCarbs] = useState(0);
  const [windowHours, setWindowHours] = useState(0);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function checkFueling() {
      try {
        const start = workoutStartTime ? new Date(workoutStartTime) : new Date();
        const hour = start.getHours();

        const latestWeightMetric = await UserMetricService.getLatest('weight');
        let weightKg = 70;
        if (latestWeightMetric) {
          const dec = await latestWeightMetric.getDecrypted();
          weightKg = dec.value;
          if (dec.unit === 'lb' || dec.unit === 'lbs') {
            weightKg = convert(weightKg, 'lb').to('kg') as number;
          }
        }

        const todayStart = localDayStartMs(start);
        const yesterdayStart = localDayKeyPlusCalendarDays(todayStart, -1);

        const logsToday = await NutritionService.getNutritionLogsForDate(new Date(todayStart));
        const logsYesterday = await NutritionService.getNutritionLogsForDate(
          new Date(yesterdayStart)
        );

        let calculatedCarbs = 0;
        let window = 0;

        if (hour < 11) {
          const yesterdayDinner = logsYesterday.filter((l) => l.type === 'dinner');
          const todayMorning = logsToday.filter(
            (l) => l.type === 'breakfast' || l.type === 'snack'
          );

          for (const log of [...yesterdayDinner, ...todayMorning]) {
            const nutrients = await log.getNutrients();
            calculatedCarbs += nutrients.carbs;
          }

          window = 14;
        } else {
          for (const log of logsToday) {
            const nutrients = await log.getNutrients();
            calculatedCarbs += nutrients.carbs;
          }

          window = hour;
        }

        setTotalCarbs(calculatedCarbs);
        setWindowHours(window);

        const threshold = weightKg;

        if (calculatedCarbs < threshold) {
          setStatus('low');
        } else {
          setStatus('optimal');
        }
      } catch (error) {
        console.error('[useWorkoutFueling] Error evaluating fueling status:', error);
        setStatus('optimal');
      } finally {
        setIsLoading(false);
      }
    }

    // eslint-disable-next-line @typescript-eslint/no-floating-promises
    checkFueling();
  }, [workoutStartTime]);

  return { status, totalCarbs, windowHours, isLoading };
}
