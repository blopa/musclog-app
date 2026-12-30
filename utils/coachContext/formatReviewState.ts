import type { ContextText } from '@/utils/coachContext/types';
import type { CoachSnapshotInput } from '@/utils/coachSnapshot';
import { trainingWeekLine } from '@/utils/coachSnapshot';
import type { ComebackPhase, WorkoutRamp } from '@/utils/comeback/comebackProgram';
import { prompts, promptText } from '@/utils/promptText';

export type ReviewComeback = {
  phase: ComebackPhase;
  week: number | null;
  rampWeeks: number;
  ramp: WorkoutRamp | null;
};

export type ReviewStateInput = {
  trainingWeek: CoachSnapshotInput['trainingWeek'];
  reviewWaiting: boolean;
  comeback: ReviewComeback | null;
};

const HEADING = prompts.coachContext.reviewState.heading;

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function comebackLine(comeback: ReviewComeback): string | null {
  if (comeback.phase === 'ramp' && comeback.week !== null) {
    return promptText(prompts.coachContext.reviewState.comebackWeek, {
      week: comeback.week,
      rampWeeks: comeback.rampWeeks,
    });
  }

  if (comeback.phase === 'graduated') {
    return promptText(prompts.coachContext.reviewState.comebackFinished, {
      rampWeeks: comeback.rampWeeks,
    });
  }

  return null;
}

function rampLine(ramp: WorkoutRamp): string {
  const values = { load: round1(ramp.loadFactor * 100), rir: ramp.targetRir };

  return ramp.maxWorkingSets === null
    ? promptText(prompts.coachContext.reviewState.rampTargets, values)
    : promptText(prompts.coachContext.reviewState.rampTargetsWithSetCap, {
        ...values,
        sets: ramp.maxWorkingSets,
      });
}

export function formatReviewState(input: ReviewStateInput): ContextText | null {
  const shared = [
    trainingWeekLine(input.trainingWeek),
    input.reviewWaiting ? prompts.coachContext.reviewState.reviewWaiting : null,
    input.comeback ? comebackLine(input.comeback) : null,
  ].filter((line): line is string => line !== null);

  if (shared.length === 0) {
    return null;
  }

  const ramp = input.comeback?.ramp ?? null;
  const long = ramp ? [...shared, rampLine(ramp)] : shared;

  return {
    short: [HEADING, ...shared].join('\n'),
    long: [HEADING, ...long].join('\n'),
  };
}
