import type { MuscleSlug } from '@/utils/muscleGroupMapping';
import { trainingRules } from '@/utils/rules/training';
import { TRAINING_BALANCE_GROUPS, type TrainingBalanceGroup } from '@/utils/trainingBalance/types';

export const TRAINING_BALANCE_GROUP_SLUGS: Record<TrainingBalanceGroup, readonly MuscleSlug[]> = {
  chest: ['chest'],
  back: ['upper-back'],
  shoulders: ['deltoids'],
  quads: ['quadriceps'],
  hamstrings: ['hamstring'],
  glutes: ['gluteal'],
  biceps: ['biceps'],
  triceps: ['triceps'],
  calves: ['calves'],
  core: ['abs', 'obliques', 'lower-back'],
};

export const MAX_EXCLUDED_GROUPS =
  TRAINING_BALANCE_GROUPS.length - trainingRules.trainingBalance.minIncludedGroups;

export function sanitizeExcludedGroups(values: readonly string[]): TrainingBalanceGroup[] {
  return TRAINING_BALANCE_GROUPS.filter((group) => values.includes(group)).slice(
    0,
    MAX_EXCLUDED_GROUPS
  );
}

export function parseExcludedGroups(raw: string | null | undefined): TrainingBalanceGroup[] {
  return raw ? sanitizeExcludedGroups(raw.split(',')) : [];
}

export function serializeExcludedGroups(groups: readonly TrainingBalanceGroup[]): string {
  return sanitizeExcludedGroups(groups).join(',');
}

export function toggleExcludedGroup(
  excluded: readonly TrainingBalanceGroup[],
  group: TrainingBalanceGroup
): TrainingBalanceGroup[] {
  if (excluded.includes(group)) {
    return excluded.filter((entry) => entry !== group);
  }

  return excluded.length < MAX_EXCLUDED_GROUPS ? [...excluded, group] : [...excluded];
}
