import { Q } from '@nozbe/watermelondb';
import { useEffect, useMemo, useState } from 'react';

import { COMEBACK_STATE_SETTING_TYPE } from '@/constants/settings';
import { database } from '@/database/database-instance';
import type Setting from '@/database/models/Setting';
import { ComebackProgressService } from '@/database/services/ComebackProgressService';
import { useLocalToday } from '@/hooks/useLocalToday';
import {
  needsComebackReconciliation,
  settleGraduatedComeback,
} from '@/utils/comeback/adaptiveComeback';
import {
  comebackDuration,
  type ComebackPhase,
  comebackPhase,
  comebackWeek,
  currentWorkoutRamp,
  type WorkoutRamp,
} from '@/utils/comeback/comebackProgram';
import { type ComebackState, parseComebackState } from '@/utils/comeback/comebackState';

export type UseComebackStateResult = {
  state: ComebackState;
  phase: ComebackPhase;
  week: number | null;
  rampWeeks: number;
  ramp: WorkoutRamp | null;
  today: number;
  isLoading: boolean;
};

export function useComebackState(): UseComebackStateResult {
  const today = useLocalToday();
  const [raw, setRaw] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // observeWithColumns: the row is updated in place on every write, which plain observe() ignores.
    const subscription = database
      .get<Setting>('settings')
      .query(Q.where('type', COMEBACK_STATE_SETTING_TYPE), Q.where('deleted_at', Q.eq(null)))
      .observeWithColumns(['value'])
      .subscribe({
        next: (rows) => {
          const newest = rows.reduce<Setting | null>(
            (latest, row) => (latest === null || row.updatedAt > latest.updatedAt ? row : latest),
            null
          );
          setRaw(newest?.value ?? null);
          setIsLoading(false);
        },
        error: (error: Error) => {
          console.error('Error observing comeback state:', error);
          setIsLoading(false);
        },
      });

    return () => subscription.unsubscribe();
  }, []);

  const state = useMemo(() => parseComebackState(raw), [raw]);

  useEffect(() => {
    const due =
      needsComebackReconciliation(state, today) || settleGraduatedComeback(state, today) !== state;
    if (!isLoading && due) {
      void ComebackProgressService.reconcile(today).catch((error) =>
        console.error('Error reconciling comeback weeks:', error)
      );
    }
  }, [state, today, isLoading]);

  return useMemo(
    () => ({
      state,
      phase: comebackPhase(state, today),
      week: comebackWeek(state, today),
      rampWeeks: comebackDuration(state),
      ramp: currentWorkoutRamp(state, today),
      today,
      isLoading,
    }),
    [state, today, isLoading]
  );
}
