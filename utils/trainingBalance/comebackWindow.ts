import { tracksWorkouts } from '@/constants/trackingFocus';
import { localDayStartMs } from '@/utils/calendarDate';
import { comebackBoundary } from '@/utils/comeback/comebackPause';
import { comebackPhase, completedComebackWeeks } from '@/utils/comeback/comebackProgram';
import type { ComebackState } from '@/utils/comeback/comebackState';
import type { TimeWindow } from '@/utils/trainingBalance/types';

export type ComebackEffect = {
  easingBackIn: boolean;
  window: TimeWindow | null;
};

export function comebackEffect(state: ComebackState, now: number): ComebackEffect {
  const { startedAt } = state;
  if (startedAt === null || state.status === 'none' || !tracksWorkouts(state.track)) {
    return { easingBackIn: false, window: null };
  }

  const phase = comebackPhase(state, localDayStartMs(new Date(now)));
  const rampFinished = completedComebackWeeks(state) >= state.adaptive.durationWeeks;
  const until = rampFinished
    ? comebackBoundary(state, state.adaptive.outcomes.length * 7, now)
    : (state.endedAt ?? now + 1);

  return {
    easingBackIn: phase === 'ramp' || phase === 'paused',
    window: until === null ? null : { from: startedAt, until },
  };
}
