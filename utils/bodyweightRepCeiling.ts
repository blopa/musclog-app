import { trainingRules } from '@/utils/rules/training';

export const BODYWEIGHT_REP_CEILING_OPTIONS = [10, 12, 15, 20, 25, 30, 35, 40, 45, 50] as const;

export type BodyweightRepCeiling = (typeof BODYWEIGHT_REP_CEILING_OPTIONS)[number];

export const isBodyweightRepCeiling = (value: unknown): value is BodyweightRepCeiling =>
  BODYWEIGHT_REP_CEILING_OPTIONS.includes(value as BodyweightRepCeiling);

const repCeilingFromRules = (value: number): BodyweightRepCeiling => {
  if (isBodyweightRepCeiling(value)) {
    return value;
  }

  throw new Error(`Rep ceiling ${value} is not one of BODYWEIGHT_REP_CEILING_OPTIONS`);
};

export const DEFAULT_BODYWEIGHT_REP_CEILING: BodyweightRepCeiling = repCeilingFromRules(
  trainingRules.bodyweight.defaultRepCeiling
);

export const WHOLE_BODY_REP_CEILING: BodyweightRepCeiling = repCeilingFromRules(
  trainingRules.bodyweight.wholeBodyRepCeiling
);

const WHOLE_BODY_LOAD_MULTIPLIER = trainingRules.bodyweight.wholeBodyLoadMultiplier;

export const defaultRepCeilingFor = (
  loadMultiplier: number | null | undefined
): BodyweightRepCeiling =>
  (loadMultiplier ?? 0) >= WHOLE_BODY_LOAD_MULTIPLIER
    ? WHOLE_BODY_REP_CEILING
    : DEFAULT_BODYWEIGHT_REP_CEILING;

export const storedRepCeiling = (value: unknown): BodyweightRepCeiling | undefined =>
  isBodyweightRepCeiling(value) ? value : undefined;

export const resolveRepCeiling = (
  stored: unknown,
  defaultCeiling: BodyweightRepCeiling
): BodyweightRepCeiling => storedRepCeiling(stored) ?? defaultCeiling;
