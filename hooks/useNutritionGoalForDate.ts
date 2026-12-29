import { Q } from '@nozbe/watermelondb';
import { useKeyedState } from 'platework/src/hooks/useKeyedState';
import { useEffect, useMemo, useReducer, useState } from 'react';

import { database } from '@/database';
import NutritionGoal from '@/database/models/NutritionGoal';
import { NutritionGoalService } from '@/database/services/NutritionGoalService';
import type { ResolvedNutritionTargets } from '@/database/services/NutritionTargetService';
import {
  subscribeToDynamicTargetInputs,
  subscribeToTargetPeriods,
} from '@/hooks/nutritionGoalObservers';
import { useResolvedNutritionTargets } from '@/hooks/useResolvedNutritionTargets';
import { localCalendarDayDate } from '@/utils/calendarDate';

export interface UseNutritionGoalForDateParams {
  date?: Date;
  enableReactivity?: boolean;
  visible?: boolean;
}

export type UseNutritionGoalForDateResult = {
  goal: NutritionGoal | null;
  resolvedMacros: ResolvedNutritionTargets | null;
  isLoading: boolean;
};

export function useNutritionGoalForDate({
  date,
  enableReactivity = true,
  visible = true,
}: UseNutritionGoalForDateParams = {}): UseNutritionGoalForDateResult {
  const asOfDayMs = localCalendarDayDate(date ?? new Date()).getTime();
  const [goal, setGoal] = useState<NutritionGoal | null>(null);
  const [isLoading, setIsLoading] = useKeyedState<boolean>(
    () => true,
    [asOfDayMs, enableReactivity]
  );
  const [version, bumpVersion] = useReducer((count: number) => count + 1, 0);

  useEffect(() => {
    let cancelled = false;

    const fetchGoal = () => {
      NutritionGoalService.getGoalForDate(new Date(asOfDayMs))
        .then((fetched) => {
          if (cancelled) {
            return;
          }

          setGoal(fetched);
          setIsLoading(false);
        })
        .catch(() => {
          if (cancelled) {
            return;
          }

          setGoal(null);
          setIsLoading(false);
        });
    };

    // eslint-disable-next-line react-you-might-not-need-an-effect/no-adjust-state-on-prop-change, react-you-might-not-need-an-effect/no-external-store-subscription -- the effect fetches the goal and subscribes to the nutrition_goals observable; that is async I/O, not a value derivable in render
    fetchGoal();

    if (!enableReactivity) {
      return () => {
        cancelled = true;
      };
    }

    const subscription = database
      .get<NutritionGoal>('nutrition_goals')
      .query(Q.where('deleted_at', Q.eq(null)))
      .observeWithColumns(['target_mode', 'is_dynamic', 'effective_until', 'updated_at'])
      .subscribe({
        next: () => {
          fetchGoal();
          bumpVersion();
        },
        error: () => {
          setGoal(null);
          setIsLoading(false);
        },
      });

    return () => {
      cancelled = true;
      subscription.unsubscribe();
    };
  }, [asOfDayMs, enableReactivity, setIsLoading]);

  const isDynamic = goal?.isDynamic ?? false;

  useEffect(() => {
    if (!enableReactivity) {
      return;
    }

    const unsubscribers = [
      ...(visible ? [subscribeToTargetPeriods(bumpVersion)] : []),
      ...(isDynamic ? [subscribeToDynamicTargetInputs(new Date(asOfDayMs), bumpVersion)] : []),
    ];

    return () => unsubscribers.forEach((unsubscribe) => unsubscribe());
  }, [asOfDayMs, enableReactivity, visible, isDynamic]);

  const resolvedMacros = useResolvedNutritionTargets(goal, asOfDayMs, version);

  return useMemo(() => ({ goal, resolvedMacros, isLoading }), [goal, resolvedMacros, isLoading]);
}
