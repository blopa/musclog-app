import type { StartSetAdjustment } from '@/utils/setAdjustment';

export const START_ADJUSTMENT_MESSAGE_KEYS = {
  progressionWeight: 'workoutSession.adjustment.startProgressionWeight',
  progressionWeightReps: 'workoutSession.adjustment.startProgressionWeightReps',
  progressionReps: 'workoutSession.adjustment.startProgressionReps',
  deload: 'workoutSession.adjustment.startDeload',
  deloadWeightReps: 'workoutSession.adjustment.startDeloadWeightReps',
  repeatWeight: 'workoutSession.adjustment.startRepeatWeight',
  repeatWeightReps: 'workoutSession.adjustment.startRepeatWeightReps',
  repeatReps: 'workoutSession.adjustment.startRepeatReps',
  reviewLighter: 'workoutSession.adjustment.startReviewLighter',
  reviewRepeat: 'workoutSession.adjustment.startReviewRepeat',
  comeback: 'workoutSession.adjustment.startComeback',
} as const;

export type StartAdjustmentMessageKey =
  (typeof START_ADJUSTMENT_MESSAGE_KEYS)[keyof typeof START_ADJUSTMENT_MESSAGE_KEYS];

export function startAdjustmentMessageKey(
  adjustment: StartSetAdjustment
): StartAdjustmentMessageKey {
  if (adjustment.source === 'weekly_review') {
    return adjustment.cause === 'deload'
      ? START_ADJUSTMENT_MESSAGE_KEYS.reviewLighter
      : START_ADJUSTMENT_MESSAGE_KEYS.reviewRepeat;
  }

  if (adjustment.source === 'comeback') {
    return START_ADJUSTMENT_MESSAGE_KEYS.comeback;
  }

  const repsMoved = adjustment.now.reps !== adjustment.plan.reps;

  switch (adjustment.cause) {
    case 'progression':
      if (adjustment.field === 'reps') {
        return START_ADJUSTMENT_MESSAGE_KEYS.progressionReps;
      }

      return repsMoved
        ? START_ADJUSTMENT_MESSAGE_KEYS.progressionWeightReps
        : START_ADJUSTMENT_MESSAGE_KEYS.progressionWeight;
    case 'deload':
      if (adjustment.field === 'reps') {
        return START_ADJUSTMENT_MESSAGE_KEYS.repeatReps;
      }

      return repsMoved
        ? START_ADJUSTMENT_MESSAGE_KEYS.deloadWeightReps
        : START_ADJUSTMENT_MESSAGE_KEYS.deload;
    case 'repeat':
      if (adjustment.field === 'reps') {
        return START_ADJUSTMENT_MESSAGE_KEYS.repeatReps;
      }

      return repsMoved
        ? START_ADJUSTMENT_MESSAGE_KEYS.repeatWeightReps
        : START_ADJUSTMENT_MESSAGE_KEYS.repeatWeight;
  }
}
