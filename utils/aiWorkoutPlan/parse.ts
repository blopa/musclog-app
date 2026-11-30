import { documentParser } from '@/utils/openLinkDocument';

import {
  MAX_PLAN_BYTES,
  normalizeWorkoutPlan,
  type PlanParseError,
  type WorkoutPlanDraft,
} from './contract';

export type PlanParseResult =
  | { ok: true; plan: WorkoutPlanDraft; skippedExercises: number }
  | { ok: false; error: PlanParseError };

export const parseWorkoutPlanText = documentParser<PlanParseResult>({
  kind: 'workout',
  maxBytes: MAX_PLAN_BYTES,
  normalize: normalizeWorkoutPlan,
  fail: (error) => ({ ok: false, error }),
});
