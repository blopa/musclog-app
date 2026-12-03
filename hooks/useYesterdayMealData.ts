import { useEffect, useState } from 'react';

import { type MealType } from '@/database/models';
import NutritionLog from '@/database/models/NutritionLog';
import { NutritionService } from '@/database/services/NutritionService';
import { useKeyedState } from '@/hooks/useKeyedState';
import {
  localCalendarDayDate,
  localCalendarDayDateFromDayKeyMs,
  localDayKeyPlusCalendarDays,
  localDayStartMs,
} from '@/utils/calendarDate';

export type YesterdayMealData = {
  logs: NutritionLog[];
  totalCalories: number;
  totalProtein: number;
  totalCarbs: number;
  totalFat: number;
  items: { name: string; calories: number }[];
};

export interface UseYesterdayMealDataParams {
  visible: boolean;
  mealType: MealType | null | undefined;
  logDate?: Date;
}

export function useYesterdayMealData({ visible, mealType, logDate }: UseYesterdayMealDataParams): {
  yesterdayMealData: YesterdayMealData | null;
  isLoadingYesterday: boolean;
  hasItemsTrackedForSelectedDate: boolean;
} {
  const [yesterdayMealData, setYesterdayMealData] = useState<YesterdayMealData | null>(null);
  const loadKey = visible && mealType ? `${mealType}|${logDate?.getTime() ?? ''}` : null;
  const [isLoadingYesterday, setIsLoadingYesterday] = useKeyedState<boolean>(
    (previous) => {
      if (previous === undefined) {
        return loadKey !== null;
      }

      return loadKey === null ? previous.value : true;
    },
    [loadKey]
  );
  const [hasItemsTrackedForSelectedDate, setHasItemsTrackedForSelectedDate] = useState(false);

  useEffect(() => {
    if (!visible || !mealType) {
      return;
    }

    let mounted = true;
    const baseDay = localCalendarDayDate(logDate ?? new Date());
    const yesterdayDay = localCalendarDayDateFromDayKeyMs(
      localDayKeyPlusCalendarDays(localDayStartMs(baseDay), -1)
    );

    const doTask = async () => {
      try {
        const [logs, todayLogs] = await Promise.all([
          NutritionService.getNutritionLogsForMeal(yesterdayDay, mealType),
          NutritionService.getNutritionLogsForMeal(baseDay, mealType),
        ]);

        if (mounted) {
          setHasItemsTrackedForSelectedDate(todayLogs.length > 0);
        }

        if (!mounted || logs.length === 0) {
          if (mounted) {
            setYesterdayMealData(null);
          }

          return;
        }

        let totalCalories = 0;
        let totalProtein = 0;
        let totalCarbs = 0;
        let totalFat = 0;
        const items: { name: string; calories: number }[] = [];
        for (const log of logs) {
          const [name, nutrients] = await Promise.all([log.getDisplayName(), log.getNutrients()]);
          totalCalories += nutrients.calories;
          totalProtein += nutrients.protein;
          totalCarbs += nutrients.carbs;
          totalFat += nutrients.fat;
          items.push({ name, calories: Math.round(nutrients.calories) });
        }

        if (mounted) {
          setYesterdayMealData({
            logs,
            totalCalories: Math.round(totalCalories),
            totalProtein: Math.round(totalProtein),
            totalCarbs: Math.round(totalCarbs),
            totalFat: Math.round(totalFat),
            items,
          });
        }
      } catch (err) {
        console.error('Error loading yesterday meal:', err);
        if (mounted) {
          setYesterdayMealData(null);
          setHasItemsTrackedForSelectedDate(false);
        }
      } finally {
        if (mounted) {
          setIsLoadingYesterday(false);
        }
      }
    };

    // eslint-disable-next-line @typescript-eslint/no-floating-promises
    doTask();

    return () => {
      mounted = false;
    };
  }, [visible, mealType, logDate, setIsLoadingYesterday]);

  const active = visible && !!mealType;
  return {
    yesterdayMealData: active ? yesterdayMealData : null,
    isLoadingYesterday: active ? isLoadingYesterday : false,
    hasItemsTrackedForSelectedDate: active ? hasItemsTrackedForSelectedDate : false,
  };
}
