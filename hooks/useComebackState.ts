import { useMemo } from 'react';

import { SETTINGS } from '@/constants/settingDefinitions';
import { useLocalToday } from '@/hooks/useLocalToday';
import { useObservedSetting } from '@/hooks/useObservedSetting';
import {
  type ComebackPhase,
  comebackPhase,
  comebackWeek,
  currentWorkoutRamp,
  type WorkoutRamp,
} from '@/utils/comeback/comebackProgram';
import type { ComebackState } from '@/utils/comeback/comebackState';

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
  const { value: state, isLoading } = useObservedSetting(
    SETTINGS.comebackState,
    'comeback.observeState'
  );

  return useMemo(
    () => ({
      state,
      phase: comebackPhase(state, today),
      week: comebackWeek(state),
      rampWeeks: state.adaptive.durationWeeks,
      ramp: currentWorkoutRamp(state, today),
      today,
      isLoading,
    }),
    [state, today, isLoading]
  );
}
