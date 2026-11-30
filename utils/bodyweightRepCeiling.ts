export const DEFAULT_BODYWEIGHT_REP_CEILING = 25;

export const WHOLE_BODY_REP_CEILING = 15;

const WHOLE_BODY_LOAD_MULTIPLIER = 0.85;

export const BODYWEIGHT_REP_CEILING_OPTIONS = [10, 12, 15, 20, 25, 30, 35, 40, 45, 50] as const;

export type BodyweightRepCeiling = (typeof BODYWEIGHT_REP_CEILING_OPTIONS)[number];

export const isBodyweightRepCeiling = (value: unknown): value is BodyweightRepCeiling =>
  BODYWEIGHT_REP_CEILING_OPTIONS.includes(value as BodyweightRepCeiling);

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
