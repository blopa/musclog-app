import { tracksNutrition, tracksWorkouts } from '@/constants/trackingFocus';
import type { ComebackAnswers, ComebackTrack } from '@/utils/comeback/comebackState';

export const SETUP_STEP_KEYS = [
  'intro',
  'track',
  'where',
  'days',
  'start',
  'eating',
  'tracking',
  'goal',
  'energy',
  'plan',
] as const;
export type SetupStepKey = (typeof SETUP_STEP_KEYS)[number];

export type SetupMode = 'start' | 'tailor' | 'edit';

export function setupSteps({
  mode,
  track,
  prefill,
}: {
  mode: SetupMode;
  track: ComebackTrack;
  prefill: ComebackAnswers;
}): SetupStepKey[] {
  const steps: SetupStepKey[] = [];
  if (mode === 'start') {
    steps.push('intro', 'track');
  }

  if (tracksWorkouts(track) && mode !== 'tailor') {
    if (!prefill.location) {
      steps.push('where');
    }

    if (!prefill.daysPerWeek) {
      steps.push('days');
    }

    if (mode === 'start') {
      steps.push('start');
    }
  }

  if (tracksNutrition(track)) {
    steps.push('eating', 'tracking', 'goal');
  }

  steps.push('energy', 'plan');

  return steps;
}

export function firstStep(steps: readonly SetupStepKey[]): SetupStepKey {
  return steps[0] ?? 'plan';
}
