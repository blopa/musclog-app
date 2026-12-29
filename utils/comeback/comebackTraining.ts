import { addDays } from 'date-fns';

import { tracksWorkouts } from '@/constants/trackingFocus';
import { localDayStartMs } from '@/utils/calendarDate';
import { comebackBoundary, isComebackPaused } from '@/utils/comeback/comebackPause';
import {
  comebackPhase,
  comebackWeek,
  currentWorkoutRamp,
  outcomeAdvances,
  type WorkoutRamp,
  workoutRamp,
} from '@/utils/comeback/comebackProgram';
import type { ComebackState, ComebackWeekOutcome } from '@/utils/comeback/comebackState';
import { progressionRules } from '@/utils/rules/progression';
import { isInTimeWindow, type TimeWindow } from '@/utils/timeWindow';

export type ComebackTraining = {
  ramp: WorkoutRamp | null;
  baseBefore: number | null;
  startedAt: number | null;
  hold: boolean;
  recoverySince: number | null;
};

export function comebackTraining(
  state: ComebackState,
  lighterWindows: readonly TimeWindow[],
  now: number
): ComebackTraining {
  const paused = isComebackPaused(state);
  const hardWeekStart = recentHardComebackReview(state, now);
  const today = localDayStartMs(new Date(now));
  const phase = comebackPhase(state, today);
  const duration = state.adaptive.durationWeeks;
  const activeRamp = () => {
    const programWeek = comebackWeek(state);
    if (paused && programWeek !== null) {
      return workoutRamp(state.answers, programWeek, duration);
    }

    const finishingRecovery =
      hardWeekStart !== null &&
      (phase === 'graduated' || state.support.maintenanceAt !== undefined);

    return finishingRecovery
      ? workoutRamp(state.answers, duration, duration)
      : currentWorkoutRamp(state, today);
  };

  const lastPause = state.support.pauses.at(-1);
  const resumedAt =
    lastPause?.until != null &&
    now < addDays(new Date(lastPause.until), progressionRules.comeback.recoveryDays).getTime()
      ? lastPause.until
      : null;
  const latest = state.adaptive.outcomes.at(-1);
  const recoveryDates = [
    hardWeekStart,
    paused ? lastPause?.from : resumedAt,
    ...lighterWindows.filter((window) => isInTimeWindow(window, now)).map((window) => window.from),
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

export function recentHardComebackReview(state: ComebackState, now: number): number | null {
  const { outcomes } = state.adaptive;
  let review: ComebackWeekOutcome | undefined;
  for (let index = outcomes.length - 1; index >= 0; index -= 1) {
    if (outcomes[index].feel === 'hard') {
      review = outcomes[index];
      break;
    }
  }

  if (!review) {
    return null;
  }

  const since = review.reviewedAt ?? comebackBoundary(state, review.calendarWeek * 7, now);
  const { recoveryDays } = progressionRules.comeback;
  return since !== null && since <= now && now < addDays(new Date(since), recoveryDays).getTime()
    ? since
    : null;
}
