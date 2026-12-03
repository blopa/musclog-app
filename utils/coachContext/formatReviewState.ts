import type { ContextBlock } from '@/utils/coachContext/types';
import type { CoachSnapshotInput } from '@/utils/coachSnapshot';
import { trainingWeekLine } from '@/utils/coachSnapshot';
import type { ComebackPhase, WorkoutRamp } from '@/utils/comeback/comebackProgram';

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

export type ReviewStateText = Pick<ContextBlock, 'short' | 'long'>;

const HEADING = 'Training and review state, from the app (facts only):';

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function comebackLine(comeback: ReviewComeback): string | null {
  if (comeback.phase === 'ramp' && comeback.week !== null) {
    return `- Comeback: week ${comeback.week} of ${comeback.rampWeeks} of their return-to-training ramp.`;
  }

  if (comeback.phase === 'graduated') {
    return `- Comeback: the ${comeback.rampWeeks}-week ramp is finished.`;
  }

  return null;
}

function rampLine(ramp: WorkoutRamp): string {
  const load = `loads about ${round1(ramp.loadFactor * 100)}% of their pre-break load`;
  const rir = `target ${ramp.targetRir} reps in reserve`;
  const sets =
    ramp.maxWorkingSets === null
      ? ''
      : `, at most ${ramp.maxWorkingSets} working sets per exercise`;

  return `- Comeback targets this week: ${load}, ${rir}${sets}.`;
}

export function formatReviewState(input: ReviewStateInput): ReviewStateText | null {
  const shared = [
    trainingWeekLine({
      targets: null,
      eatenToday: null,
      loggedFoodToday: false,
      weightChange: null,
      workout: null,
      trainingWeek: input.trainingWeek,
    }),
    input.reviewWaiting ? '- Weekly Review: a review of a past week is waiting for them.' : null,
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
