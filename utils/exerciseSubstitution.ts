import type { EquipmentType, MechanicType, MuscleGroup } from '@/database/models/Exercise';
import { muscleGroupFamily } from '@/database/models/muscleGroupFamily';
import { trainingRules } from '@/utils/rules/training';

import { type GymSnapshot, isEquipmentAvailable } from './gym';

export type RestrictionKind = 'dislike' | 'injury' | 'never';

export interface ActiveRestriction {
  exerciseId: string;
  kind: RestrictionKind;
  expiresAt?: number | null;
}

export interface SubstitutionExercise {
  id: string;
  name: string;
  muscleGroup: MuscleGroup;
  equipmentType: EquipmentType;
  mechanicType: MechanicType;
}

export interface SubstitutionContext {
  restrictions: readonly ActiveRestriction[];
  gym?: Pick<GymSnapshot, 'equipment'> | null;
  recentExerciseIds?: ReadonlySet<string>;
  now?: number;
}

export interface RankedSubstitute<T extends SubstitutionExercise> {
  exercise: T;
  score: number;
  sameFamily: boolean;
  disliked: boolean;
}

export type ExclusionReason = 'equipment' | 'injury' | 'never';

const SAME_FAMILY = trainingRules.substitution.sameFamily;
const SAME_MUSCLE_GROUP = trainingRules.substitution.sameMuscleGroup;
const SAME_MECHANIC = trainingRules.substitution.sameMechanic;
const SAME_EQUIPMENT = trainingRules.substitution.sameEquipment;
const RECENTLY_USED = trainingRules.substitution.recentlyUsed;
const DISLIKED = trainingRules.substitution.disliked;

export const isRestrictionActive = (restriction: ActiveRestriction, now: number): boolean =>
  restriction.expiresAt == null || restriction.expiresAt > now;

export function activeRestrictionFor(
  exerciseId: string,
  restrictions: readonly ActiveRestriction[],
  now: number = Date.now()
): ActiveRestriction | undefined {
  const strictness: Record<RestrictionKind, number> = { never: 3, injury: 2, dislike: 1 };
  return restrictions
    .filter(
      (restriction) =>
        restriction.exerciseId === exerciseId && isRestrictionActive(restriction, now)
    )
    .sort((a, b) => strictness[b.kind] - strictness[a.kind])[0];
}

export function exerciseExclusionReason(
  exercise: Pick<SubstitutionExercise, 'id' | 'equipmentType'>,
  ctx: SubstitutionContext
): ExclusionReason | null {
  const restriction = activeRestrictionFor(exercise.id, ctx.restrictions, ctx.now);
  if (restriction?.kind === 'never') {
    return 'never';
  }

  if (restriction?.kind === 'injury') {
    return 'injury';
  }

  if (!isEquipmentAvailable(exercise.equipmentType, ctx.gym)) {
    return 'equipment';
  }

  return null;
}

export const isDisliked = (
  exerciseId: string,
  restrictions: readonly ActiveRestriction[],
  now: number = Date.now()
): boolean => activeRestrictionFor(exerciseId, restrictions, now)?.kind === 'dislike';

export function excludedExerciseIds(
  restrictions: readonly ActiveRestriction[],
  now: number = Date.now()
): string[] {
  return [...new Set(restrictions.map((restriction) => restriction.exerciseId))].filter((id) => {
    const kind = activeRestrictionFor(id, restrictions, now)?.kind;
    return kind === 'never' || kind === 'injury';
  });
}

export function isExerciseSuggestible(
  exercise: Pick<SubstitutionExercise, 'id' | 'equipmentType'>,
  ctx: SubstitutionContext
): boolean {
  return exerciseExclusionReason(exercise, ctx) === null;
}

export function rankSubstitutes<T extends SubstitutionExercise>(
  current: SubstitutionExercise,
  candidates: readonly T[],
  ctx: SubstitutionContext
): RankedSubstitute<T>[] {
  const currentFamily = muscleGroupFamily(current.muscleGroup);

  return candidates
    .filter((candidate) => candidate.id !== current.id && isExerciseSuggestible(candidate, ctx))
    .map((candidate) => {
      const sameFamily = muscleGroupFamily(candidate.muscleGroup) === currentFamily;
      const disliked = isDisliked(candidate.id, ctx.restrictions, ctx.now);

      let score = 0;
      if (sameFamily) {
        score += SAME_FAMILY;
      }

      if (candidate.muscleGroup === current.muscleGroup) {
        score += SAME_MUSCLE_GROUP;
      }

      if (candidate.mechanicType === current.mechanicType) {
        score += SAME_MECHANIC;
      }

      if (candidate.equipmentType === current.equipmentType) {
        score += SAME_EQUIPMENT;
      }

      if (ctx.recentExerciseIds?.has(candidate.id)) {
        score += RECENTLY_USED;
      }

      if (disliked) {
        score += DISLIKED;
      }

      return { exercise: candidate, score, sameFamily, disliked };
    })
    .sort((a, b) => b.score - a.score || a.exercise.name.localeCompare(b.exercise.name));
}

export const SUBSTITUTION_REASONS = [
  'equipment_unavailable',
  'pain',
  'too_hard',
  'too_easy',
  'dislike',
  'machine_occupied',
  'just_today',
] as const;

export type SubstitutionReason = (typeof SUBSTITUTION_REASONS)[number];

export const isSubstitutionReason = (value: unknown): value is SubstitutionReason =>
  typeof value === 'string' && (SUBSTITUTION_REASONS as readonly string[]).includes(value);

export const SESSION_ONLY_REASONS: readonly SubstitutionReason[] = [
  'just_today',
  'machine_occupied',
];

export interface SubstitutionOutcome {
  reason: SubstitutionReason;
  restriction?: { kind: RestrictionKind; expiresAt?: number | null };
  removeEquipmentFromGym?: boolean;
}

export function restrictionKindForReason(
  reason: SubstitutionReason
): Exclude<RestrictionKind, 'never'> | null {
  if (reason === 'pain') {
    return 'injury';
  }

  if (reason === 'dislike') {
    return 'dislike';
  }

  return null;
}

export const INJURY_EXPIRY_OPTIONS = ['2w', '4w', '12w', 'open'] as const;

export type InjuryExpiryOption = (typeof INJURY_EXPIRY_OPTIONS)[number];

const MS_PER_DAY = 86_400_000;
const INJURY_EXPIRY_DAYS: Record<Exclude<InjuryExpiryOption, 'open'>, number> = {
  '2w': 14,
  '4w': 28,
  '12w': 84,
};

export function injuryExpiryTimestamp(
  option: InjuryExpiryOption,
  now: number = Date.now()
): number | null {
  return option === 'open' ? null : now + INJURY_EXPIRY_DAYS[option] * MS_PER_DAY;
}

export function injuryExpiryOptionFor(
  expiresAt: number | null | undefined,
  now: number = Date.now()
): InjuryExpiryOption {
  if (expiresAt == null) {
    return 'open';
  }

  const days = (expiresAt - now) / MS_PER_DAY;
  if (days <= 21) {
    return '2w';
  }

  return days <= 56 ? '4w' : '12w';
}
