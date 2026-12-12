import type { TFunction } from 'i18next';

import type { RestrictionKind } from '@/utils/exerciseSubstitution';

const RESTRICTION_BADGE_KEYS = {
  never: 'workoutSettings.restrictions.badge.never',
  injury: 'workoutSettings.restrictions.badge.injury',
  dislike: 'workoutSettings.restrictions.badge.dislike',
} as const satisfies Record<RestrictionKind, string>;

export function describeExerciseRow(
  base: string,
  restriction: RestrictionKind | undefined,
  t: TFunction
): string {
  return restriction
    ? t('common.joinBullet', { first: base, second: t(RESTRICTION_BADGE_KEYS[restriction]) })
    : base;
}
