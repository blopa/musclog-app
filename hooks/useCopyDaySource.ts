import { useEffect } from 'react';

import type Food from '@/database/models/Food';
import type { MealType } from '@/database/models/NutritionLog';
import { NutritionService } from '@/database/services/NutritionService';
import { useKeyedState } from '@/hooks/useKeyedState';
import { utcDayKeyFromLocalDate } from '@/utils/calendarDate';
import { buildCopyDaySections, type CopyDaySection } from '@/utils/copyDaySelection';
import { handleError } from '@/utils/handleError';

export type RecentLoggedDay = {
  dayKey: number;
  itemCount: number;
  calories: number;
};

type UseCopyDaySourceParams = {
  enabled: boolean;
  targetDate: Date;
  sourceDate: Date | null;
  mealType?: MealType;
};

type UseCopyDaySourceResult = {
  recentDays: RecentLoggedDay[];
  isLoadingRecentDays: boolean;
  sections: CopyDaySection[];
  isLoadingPreview: boolean;
  isSourceEmpty: boolean;
};

const RECENT_DAY_LIMIT = 14;
const RECENT_DAY_LOOKBACK_DAYS = 60;

export function useCopyDaySource({
  enabled,
  targetDate,
  sourceDate,
  mealType,
}: UseCopyDaySourceParams): UseCopyDaySourceResult {
  const targetDayKey = utcDayKeyFromLocalDate(targetDate);

  const recentKey = enabled ? `${targetDayKey}|${mealType ?? ''}` : null;

  const [recentDays, setRecentDays] = useKeyedState<RecentLoggedDay[]>(
    (previous) => (previous === undefined || recentKey === null ? [] : previous.value),
    [recentKey]
  );
  const [isLoadingRecentDays, setIsLoadingRecentDays] = useKeyedState<boolean>(
    (previous) => {
      if (previous === undefined) {
        return enabled;
      }

      return recentKey === null ? previous.value : true;
    },
    [recentKey]
  );

  useEffect(() => {
    if (!enabled) {
      return undefined;
    }

    let cancelled = false;

    NutritionService.getRecentLoggedDays(RECENT_DAY_LIMIT, RECENT_DAY_LOOKBACK_DAYS, {
      excludeDayKey: targetDayKey,
      mealType,
    })
      .then((days) => {
        if (!cancelled) {
          setRecentDays(days);
        }
      })
      .catch((error) => {
        if (!cancelled) {
          setRecentDays([]);
        }

        // eslint-disable-next-line @typescript-eslint/no-floating-promises
        handleError(error, 'copyDay.loadRecentDays', { showSnackbar: false });
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoadingRecentDays(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [enabled, targetDayKey, mealType, setIsLoadingRecentDays, setRecentDays]);

  const sourceDayKey = sourceDate ? utcDayKeyFromLocalDate(sourceDate) : null;

  const previewKey = enabled && sourceDate ? `${sourceDayKey}|${mealType ?? ''}` : null;

  const [sections, setSections] = useKeyedState<CopyDaySection[]>(
    (previous) => (previous === undefined || previewKey === null ? [] : previous.value),
    [previewKey]
  );
  const [isLoadingPreview, setIsLoadingPreview] = useKeyedState<boolean>(
    (previous) => {
      if (previous === undefined) {
        return Boolean(enabled && sourceDate);
      }

      return previewKey === null ? previous.value : true;
    },
    [previewKey]
  );
  const [hasLoadedPreview, setHasLoadedPreview] = useKeyedState<boolean>(() => false, [previewKey]);

  useEffect(() => {
    const dayToLoad = enabled ? sourceDate : null;

    if (!dayToLoad) {
      return undefined;
    }

    let cancelled = false;

    const load = async () => {
      try {
        const logs =
          mealType === undefined
            ? await NutritionService.getNutritionLogsForDate(dayToLoad)
            : await NutritionService.getNutritionLogsForMeal(dayToLoad, mealType);
        const resolved = await Promise.all(
          logs.map(async (log) => {
            let food: Food | null = null;
            try {
              food = await log.food;
            } catch {}

            const [nutrients, gramWeight, displayName] = await Promise.all([
              log.getNutrients(),
              log.getGramWeight(),
              log.getDisplayName(),
            ]);
            return { log, food, nutrients, gramWeight, displayName };
          })
        );

        if (!cancelled) {
          setSections(buildCopyDaySections(resolved));
        }
      } catch (error) {
        if (!cancelled) {
          setSections([]);
        }

        // eslint-disable-next-line @typescript-eslint/no-floating-promises
        handleError(error, 'copyDay.loadSourceDay', { showSnackbar: false });
      } finally {
        if (!cancelled) {
          setIsLoadingPreview(false);
          setHasLoadedPreview(true);
        }
      }
    };

    // eslint-disable-next-line @typescript-eslint/no-floating-promises
    load();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, sourceDayKey, mealType]);

  return {
    recentDays,
    isLoadingRecentDays,
    sections,
    isLoadingPreview,
    isSourceEmpty: hasLoadedPreview && sections.length === 0,
  };
}
