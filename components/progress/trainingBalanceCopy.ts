import type {
  TrainingBalanceBand,
  TrainingBalanceGroup,
  TrainingBalanceGroupResult,
  TrainingBalancePartId,
} from '@/utils/trainingBalance/types';

export const TRAINING_BALANCE_BAND_KEYS = {
  strong: 'trainingBalance.bands.strong',
  solid: 'trainingBalance.bands.solid',
  moderate: 'trainingBalance.bands.moderate',
  focused: 'trainingBalance.bands.focused',
} as const satisfies Record<TrainingBalanceBand, string>;

export const TRAINING_BALANCE_GROUP_KEYS = {
  chest: 'muscleLoad.muscles.chest',
  back: 'muscleLoad.muscles.upperBack',
  shoulders: 'muscleLoad.muscles.deltoids',
  quads: 'muscleLoad.muscles.quadriceps',
  hamstrings: 'muscleLoad.muscles.hamstring',
  glutes: 'muscleLoad.muscles.gluteal',
  biceps: 'muscleLoad.muscles.biceps',
  triceps: 'muscleLoad.muscles.triceps',
  calves: 'muscleLoad.muscles.calves',
  core: 'trainingBalance.groups.core',
} as const satisfies Record<TrainingBalanceGroup, string>;

export const TRAINING_BALANCE_PART_KEYS = {
  spread: 'trainingBalance.parts.spread',
  sets: 'trainingBalance.parts.sets',
  lifts: 'trainingBalance.parts.lifts',
} as const satisfies Record<TrainingBalancePartId, string>;

export function wellCoveredGroups(
  groups: readonly TrainingBalanceGroupResult[]
): TrainingBalanceGroup[] {
  return groups
    .filter((entry) => entry.spreadCredit >= 1 && entry.setsCredit >= 1)
    .map((entry) => entry.group);
}
