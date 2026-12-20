import { addDays } from 'date-fns';

import { tracksWorkouts } from '@/constants/trackingFocus';
import { localDayStartMs } from '@/utils/calendarDate';
import {
  comebackDuration,
  comebackPhase,
  comebackWeek,
  currentWorkoutRamp,
  outcomeAdvances,
  type WorkoutRamp,
  workoutRamp,
} from '@/utils/comeback/comebackProgram';
import type { ComebackState } from '@/utils/comeback/comebackState';
import { isComebackPaused, recentHardComebackReview } from '@/utils/comeback/comebackSupport';
import { progressionRules } from '@/utils/rules/progression';

export type ComebackTraining = {
  ramp: WorkoutRamp | null;
  baseBefore: number | null;
  startedAt: number | null;
  hold: boolean;
  recoverySince: number | null;
};

export function comebackTraining(
  state: ComebackState,
  lighterWindows: readonly { from: number; until: number }[],
  now: number
): ComebackTraining {
  const paused = isComebackPaused(state);
  const hardWeekStart = recentHardComebackReview(state, now);
  const today = localDayStartMs(new Date(now));
  const phase = comebackPhase(state, today);
  const duration = comebackDuration(state);
  const activeRamp = () => {
    const programWeek = comebackWeek(state);
    if (paused && programWeek !== null) {
      return workoutRamp(state.answers, programWeek, duration);
    }

    const finishingRecovery =
      hardWeekStart !== null &&
      (phase === 'graduated' || state.support?.maintenanceAt !== undefined);

    return finishingRecovery
      ? workoutRamp(state.answers, duration, duration)
      : currentWorkoutRamp(state, today);
  };

  const lastPause = state.support?.pauses.at(-1);
  const resumedAt =
    lastPause?.until != null &&
    now < addDays(new Date(lastPause.until), progressionRules.comeback.recoveryDays).getTime()
      ? lastPause.until
      : null;
  const latest = state.adaptive.outcomes.at(-1);
  const recoveryDates = [
    hardWeekStart,
    paused ? lastPause?.from : resumedAt,
    ...lighterWindows
      .filter((window) => window.from <= now && now < window.until)
      .map((window) => window.from),
  ].filter((at): at is number => at != null);

  return {
    ramp: tracksWorkouts(state.track) ? activeRamp() : null,
    baseBefore: state.baseBefore,
    startedAt: state.startedAt,
    hold:
      paused ||
      resumedAt !== null ||
      hardWeekStart !== null ||
      (!!latest && !outcomeAdvances(latest)),
    recoverySince: recoveryDates.length ? Math.max(...recoveryDates) : null,
  };
}
