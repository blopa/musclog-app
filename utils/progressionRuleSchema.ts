export const PROGRESSION_RULE_TYPES = [
  'double_progression',
  'linear',
  'top_set_backoff',
  'percentage',
] as const;

export type ProgressionRuleType = (typeof PROGRESSION_RULE_TYPES)[number];

export type DoubleProgressionRule = {
  type: 'double_progression';
  repMin: number;
  repMax: number;
};

export type LinearProgressionRule = {
  type: 'linear';
  reps: number;
  failuresBeforeDeload: number;
  deloadPercent: number;
};

export type TopSetBackoffRule = {
  type: 'top_set_backoff';
  repMin: number;
  repMax: number;
  backoffPercent: number;
  backoffReps: number;
};

export type PercentageRule = {
  type: 'percentage';
  reps: number;
  percentOfTrainingMax: number;
  trainingMaxPercent: number;
  failuresBeforeReset: number;
  resetPercent: number;
  trainingMaxKg?: number;
};

export type ResetMarker = { resetAt?: number };

export type ProgressionRule = (
  DoubleProgressionRule | LinearProgressionRule | TopSetBackoffRule | PercentageRule
) &
  ResetMarker;

type NumericField<R> = {
  [K in keyof R]-?: R[K] extends number | undefined ? K : never;
}[keyof R];

export type FieldBounds = { min: number; max: number; step: number };

export const PROGRESSION_HISTORY_SESSIONS = 5;

export const PROGRESSION_RULE_BOUNDS = {
  double_progression: {
    repMin: { min: 1, max: 50, step: 1 },
    repMax: { min: 1, max: 50, step: 1 },
  },
  linear: {
    reps: { min: 1, max: 50, step: 1 },
    failuresBeforeDeload: { min: 1, max: PROGRESSION_HISTORY_SESSIONS, step: 1 },
    deloadPercent: { min: 5, max: 50, step: 5 },
  },
  top_set_backoff: {
    repMin: { min: 1, max: 50, step: 1 },
    repMax: { min: 1, max: 50, step: 1 },
    backoffPercent: { min: 50, max: 95, step: 5 },
    backoffReps: { min: 1, max: 50, step: 1 },
  },
  percentage: {
    reps: { min: 1, max: 50, step: 1 },
    percentOfTrainingMax: { min: 30, max: 100, step: 2.5 },
    trainingMaxPercent: { min: 70, max: 100, step: 5 },
    failuresBeforeReset: { min: 1, max: PROGRESSION_HISTORY_SESSIONS, step: 1 },
    resetPercent: { min: 5, max: 20, step: 5 },
    trainingMaxKg: { min: 1, max: 1000, step: 2.5 },
  },
} as const satisfies {
  [T in ProgressionRuleType]: Record<
    NumericField<Omit<Extract<ProgressionRule, { type: T }>, 'type' | 'resetAt'>>,
    FieldBounds
  >;
};

export const DEFAULT_PROGRESSION_RULES = {
  double_progression: { type: 'double_progression', repMin: 8, repMax: 12 },
  linear: { type: 'linear', reps: 5, failuresBeforeDeload: 3, deloadPercent: 10 },
  top_set_backoff: {
    type: 'top_set_backoff',
    repMin: 4,
    repMax: 6,
    backoffPercent: 85,
    backoffReps: 8,
  },
  percentage: {
    type: 'percentage',
    reps: 5,
    percentOfTrainingMax: 80,
    trainingMaxPercent: 90,
    failuresBeforeReset: 2,
    resetPercent: 10,
  },
} as const satisfies { [T in ProgressionRuleType]: Extract<ProgressionRule, { type: T }> };

export const defaultProgressionRule = (type: ProgressionRuleType): ProgressionRule => ({
  ...DEFAULT_PROGRESSION_RULES[type],
});

const isFiniteNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);

const inBounds = (value: unknown, bounds: FieldBounds): value is number =>
  isFiniteNumber(value) && value >= bounds.min && value <= bounds.max;

const FIELDS_ADDED_LATER: Partial<Record<ProgressionRuleType, Record<string, number>>> = {
  percentage: {
    failuresBeforeReset: DEFAULT_PROGRESSION_RULES.percentage.failuresBeforeReset,
    resetPercent: DEFAULT_PROGRESSION_RULES.percentage.resetPercent,
  },
};

export function toProgressionRule(value: unknown): ProgressionRule | null {
  if (!value || typeof value !== 'object') {
    return null;
  }

  const candidate = value as Record<string, unknown>;
  const type = candidate.type;
  if (!PROGRESSION_RULE_TYPES.includes(type as ProgressionRuleType)) {
    return null;
  }

  const bounds: Record<string, FieldBounds> = PROGRESSION_RULE_BOUNDS[type as ProgressionRuleType];
  const rule: Record<string, unknown> = { type };
  if (isFiniteNumber(candidate.resetAt) && candidate.resetAt > 0) {
    rule.resetAt = candidate.resetAt;
  }

  const addedLater = FIELDS_ADDED_LATER[type as ProgressionRuleType] ?? {};
  for (const [field, fieldBounds] of Object.entries(bounds)) {
    const fieldValue = candidate[field] ?? addedLater[field];
    if (field === 'trainingMaxKg' && fieldValue == null) {
      continue;
    }

    if (!inBounds(fieldValue, fieldBounds)) {
      return null;
    }

    rule[field] = fieldValue;
  }

  if ('repMin' in rule && (rule.repMin as number) > (rule.repMax as number)) {
    return null;
  }

  return rule as ProgressionRule;
}

function parseJson(raw: string | null | undefined): unknown {
  if (!raw) {
    return null;
  }

  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function parseProgressionRule(raw: string | null | undefined): ProgressionRule | null {
  return toProgressionRule(parseJson(raw));
}

export function serializeProgressionRule(
  rule: ProgressionRule | null | undefined
): string | undefined {
  const normalized = rule ? toProgressionRule(rule) : null;
  return normalized ? JSON.stringify(normalized) : undefined;
}

export type ProgressionSessionState = { trainingMaxKg: number };

export function serializeSessionProgression(
  rule: ProgressionRule,
  state: ProgressionSessionState | null
): string | undefined {
  const serialized = serializeProgressionRule(rule);
  if (!serialized || !state) {
    return serialized;
  }

  return JSON.stringify({ ...JSON.parse(serialized), state });
}

export function parseSessionProgressionState(
  raw: string | null | undefined
): ProgressionSessionState | null {
  const parsed = parseJson(raw) as { state?: { trainingMaxKg?: unknown } } | null;
  const trainingMaxKg = parsed?.state?.trainingMaxKg;
  return isFiniteNumber(trainingMaxKg) && trainingMaxKg > 0 ? { trainingMaxKg } : null;
}
