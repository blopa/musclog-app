import { asBirthday } from '@/utils/ageGate';
import { isValidBodyFat } from '@/utils/nutritionCalculator';
import type { HouseholdCheck, ScaleRules } from '@/utils/scales/householdGuard';
import {
  type CompositionMetric,
  MEASUREMENT_METHODS,
  type MeasurementMethod,
  type ReadingDecision,
  type ScaleComposition,
  type ScaleReadingDraft,
} from '@/utils/scales/types';

export interface BodyFatProfile {
  heightCm: number | null;
  birthDate: Date | number | null;
  sex: string | null;
}

export type DroppedValue = CompositionMetric | 'impedance';

export type DropReason =
  | 'implausibleImpedance'
  | 'implausibleValue'
  | 'unknownMethod'
  | 'methodNotAllowed'
  | 'noProfileForFat'
  | 'switchedOff';

export interface DroppedEntry {
  value: DroppedValue;
  reason: DropReason;
}

export type ReadingVerdict = { kind: 'accept' } | { kind: 'reject'; reason: 'outOfRange' };

export interface AssessedReading {
  verdict: ReadingVerdict;
  reading: ScaleReadingDraft;
  bodyFatPercent: number | null;
  dropped: DroppedEntry[];
}

const COMPOSITION_METRICS: readonly CompositionMetric[] = [
  'bodyFat',
  'muscleMass',
  'leanMass',
  'water',
  'boneMass',
  'visceralFat',
];

const BODY_FAT_METHODS: readonly MeasurementMethod[] = [
  'scaleEstimate',
  'impedanceEstimate',
  'impedanceEquation',
];

const OTHER_METRIC_METHODS: readonly MeasurementMethod[] = ['measured', 'scaleEstimate'];

function isKnownMethod(method: unknown): method is MeasurementMethod {
  return MEASUREMENT_METHODS.some((known) => known === method);
}

export function hasProfileForEquationFat(profile: BodyFatProfile): boolean {
  const height = profile.heightCm;
  const hasHeight = height !== null && Number.isFinite(height) && height > 0;
  const hasSex = profile.sex === 'male' || profile.sex === 'female';

  return hasHeight && hasSex;
}

export function hasProfileForImpedanceFat(profile: BodyFatProfile, now: number): boolean {
  return hasProfileForEquationFat(profile) && asBirthday(profile.birthDate, new Date(now)) !== null;
}

function isInRange(value: number, range: { min: number; max: number }): boolean {
  return Number.isFinite(value) && value >= range.min && value <= range.max;
}

function assessComposition(
  metric: CompositionMetric,
  entry: ScaleComposition,
  context: { profile: BodyFatProfile; saveBodyFat: boolean; now: number }
): DropReason | null {
  if (!isKnownMethod(entry.method)) {
    return 'unknownMethod';
  }

  if (metric !== 'bodyFat') {
    if (!OTHER_METRIC_METHODS.includes(entry.method)) {
      return 'methodNotAllowed';
    }

    return Number.isFinite(entry.value) && entry.value >= 0 ? null : 'implausibleValue';
  }

  if (!context.saveBodyFat) {
    return 'switchedOff';
  }

  if (!BODY_FAT_METHODS.includes(entry.method)) {
    return 'methodNotAllowed';
  }

  if (
    entry.method === 'impedanceEstimate' &&
    !hasProfileForImpedanceFat(context.profile, context.now)
  ) {
    return 'noProfileForFat';
  }

  if (entry.method === 'impedanceEquation' && !hasProfileForEquationFat(context.profile)) {
    return 'noProfileForFat';
  }

  return isValidBodyFat(entry.value) ? null : 'implausibleValue';
}

export function assessReading(input: {
  draft: ScaleReadingDraft;
  rules: ScaleRules;
  profile: BodyFatProfile;
  saveBodyFat: boolean;
  now: number;
}): AssessedReading {
  const { draft, rules } = input;
  const dropped: DroppedEntry[] = [];

  if (!isInRange(draft.weightKg, rules.weightKg)) {
    return {
      verdict: { kind: 'reject', reason: 'outOfRange' },
      reading: draft,
      bodyFatPercent: null,
      dropped,
    };
  }

  let impedanceOhm = draft.impedanceOhm;
  if (impedanceOhm !== null && !isInRange(impedanceOhm, rules.impedanceOhm)) {
    impedanceOhm = null;
    dropped.push({ value: 'impedance', reason: 'implausibleImpedance' });
  }

  const composition: ScaleReadingDraft['composition'] = {};
  for (const metric of COMPOSITION_METRICS) {
    const entry = draft.composition[metric];
    if (!entry) {
      continue;
    }

    const reason = assessComposition(metric, entry, input);
    if (reason) {
      dropped.push({ value: metric, reason });
    } else {
      composition[metric] = entry;
    }
  }

  return {
    verdict: { kind: 'accept' },
    reading: { ...draft, impedanceOhm, composition },
    bodyFatPercent: composition.bodyFat?.value ?? null,
    dropped,
  };
}

export function decideReading(input: {
  assessment: AssessedReading;
  duplicate: ReadingDecision | null;
  household: HouseholdCheck | null;
}): ReadingDecision {
  const { assessment, duplicate, household } = input;
  if (assessment.verdict.kind === 'reject') {
    return { kind: 'reject', reason: assessment.verdict.reason };
  }

  if (duplicate) {
    return duplicate;
  }

  if (household?.farFromLast) {
    return { kind: 'review', reason: 'farFromLast' };
  }

  return { kind: 'save' };
}
