import {
  getDecimalSeparator,
  parseLocalizedDecimalString,
  parseStrictLocalizedNumber,
} from 'platework/src/utils/localizedDecimalInput';

import type { Units } from '@/constants/settings';
import type { EnrichedWorkoutLogSet } from '@/database/services/WorkoutService';
import type { SessionSetValues } from '@/database/services/WorkoutSessionService';
import type { SessionDraft } from '@/hooks/useWorkoutSessionController';
import { displayWeightKgNumeric } from '@/utils/formatDisplayWeight';
import { RPE_AT_FAILURE } from '@/utils/setEffort';
import { displayToKg } from '@/utils/unitConversion';
import { isPerformedWorkoutSet } from '@/utils/workoutSetCompletion';

const formatInput = (value: number, locale: string, maximumFractionDigits: number) =>
  new Intl.NumberFormat(locale, { useGrouping: false, maximumFractionDigits }).format(value);

export function draftFromSet(
  set: EnrichedWorkoutLogSet,
  units: Units,
  locale: string
): SessionDraft {
  const rated = set.rirRecorded || (set.rirRecorded == null && isPerformedWorkoutSet(set));
  return {
    weight: formatInput(displayWeightKgNumeric(set.weight, units), locale, 2),
    reps: String(set.reps),
    rir: rated ? String(set.repsInReserve) : '',
    rpe: set.difficultyLevel ? String(set.difficultyLevel) : '',
    partials: String(set.partials ?? 0),
  };
}

export function draftFromPrevious(
  current: SessionDraft,
  previous: { weightKg: number; reps: number },
  units: Units,
  locale: string
): SessionDraft {
  return {
    ...current,
    weight: formatInput(displayWeightKgNumeric(previous.weightKg, units), locale, 2),
    reps: String(previous.reps),
  };
}

export function liveWeightKg(
  set: EnrichedWorkoutLogSet,
  draft: Partial<SessionDraft> | undefined,
  units: Units,
  locale: string
): number {
  const typed = draft?.weight;
  if (typed === undefined || !typed.trim()) {
    return set.weight;
  }

  const parsed = parseLocalizedDecimalString(
    typed,
    getDecimalSeparator(draft?.weightLocale ?? locale)
  );
  return Number.isFinite(parsed) ? displayToKg(parsed, draft?.weightUnits ?? units) : set.weight;
}

export function stampWeightPatch(
  patch: Partial<SessionDraft>,
  units: Units,
  locale: string
): Partial<SessionDraft> {
  return patch.weight === undefined
    ? patch
    : { ...patch, weightUnits: units, weightLocale: locale };
}

export function reconcileWeightDraft(
  draft: Partial<SessionDraft> | undefined,
  units: Units,
  locale: string
): Partial<SessionDraft> | null {
  if (
    !draft?.weight?.trim() ||
    !draft.weightUnits ||
    !draft.weightLocale ||
    (draft.weightUnits === units && draft.weightLocale === locale)
  ) {
    return null;
  }

  const parsed = parseLocalizedDecimalString(draft.weight, getDecimalSeparator(draft.weightLocale));
  if (!Number.isFinite(parsed)) {
    return { weight: '', weightUnits: units, weightLocale: locale };
  }

  const kg = displayToKg(parsed, draft.weightUnits);
  return {
    weight: formatInput(displayWeightKgNumeric(kg, units), locale, 2),
    weightUnits: units,
    weightLocale: locale,
  };
}

const strictNumber = (text: string | undefined, locale: string) =>
  parseStrictLocalizedNumber(text, getDecimalSeparator(locale));

export type EffortDraftField = 'rir' | 'rpe' | 'partials';

export type SetDraftField = 'weight' | 'reps' | EffortDraftField;

export const EFFORT_RANGE = {
  rir: { min: 0, max: 9 },
  rpe: { min: 1, max: 10 },
} as const;

const MAX_SET_REPS = 999;

export function setDraftProblem(draft: SessionDraft, locale: string): SetDraftField | null {
  if (strictNumber(draft.weight, locale) == null) {
    return 'weight';
  }

  const reps = strictNumber(draft.reps, locale);
  if (reps == null || !Number.isInteger(reps) || reps <= 0 || reps > MAX_SET_REPS) {
    return 'reps';
  }

  return effortDraftProblems(draft, locale)[0] ?? null;
}

export function effortDraftProblems(draft: SessionDraft, locale: string): EffortDraftField[] {
  const problems: EffortDraftField[] = [];
  const outside = (text: string | undefined, min: number, max: number, integer = false) => {
    if (!text?.trim()) {
      return false;
    }

    const value = strictNumber(text, locale);
    return value == null || value < min || value > max || (integer && !Number.isInteger(value));
  };

  if (outside(draft.rir, EFFORT_RANGE.rir.min, EFFORT_RANGE.rir.max)) {
    problems.push('rir');
  }

  if (outside(draft.rpe, EFFORT_RANGE.rpe.min, EFFORT_RANGE.rpe.max)) {
    problems.push('rpe');
  }

  if (outside(draft.partials, 0, MAX_SET_REPS, true)) {
    problems.push('partials');
  }

  return problems;
}

export function linkEffortPatch(
  patch: Partial<SessionDraft>,
  locale: string
): Partial<SessionDraft> {
  const counterpart = (text: string, min: number): string | null => {
    if (!text.trim()) {
      return '';
    }

    const value = strictNumber(text, locale);
    if (value == null || value > RPE_AT_FAILURE) {
      return null;
    }

    return formatInput(Math.max(min, RPE_AT_FAILURE - value), locale, 1);
  };

  if (patch.rir !== undefined && patch.rpe === undefined) {
    const rpe = counterpart(patch.rir, 1);
    return rpe == null ? patch : { ...patch, rpe };
  }

  if (patch.rpe !== undefined && patch.rir === undefined) {
    const rir = counterpart(patch.rpe, 0);
    return rir == null ? patch : { ...patch, rir };
  }

  return patch;
}

export function valuesFromDraft(
  draft: SessionDraft,
  units: Units,
  locale: string,
  manual: boolean
): SessionSetValues {
  const separator = getDecimalSeparator(locale);
  const parse = (value?: string) => parseLocalizedDecimalString(value ?? '', separator);
  const difficultyLevel = draft.rpe?.trim() ? parse(draft.rpe) : undefined;
  let repsInReserve: number | undefined;
  if (draft.rir?.trim()) {
    repsInReserve = parse(draft.rir);
  } else if (difficultyLevel != null && Number.isFinite(difficultyLevel)) {
    repsInReserve = Math.max(0, RPE_AT_FAILURE - difficultyLevel);
  }

  return {
    weight: displayToKg(parse(draft.weight), units),
    reps: Number(draft.reps),
    partials: Number(draft.partials || 0),
    repsInReserve,
    difficultyLevel,
    manual,
  };
}

export function stepInput(
  value: string,
  delta: number,
  locale: string,
  fractionDigits: number
): string {
  const current = parseLocalizedDecimalString(value, getDecimalSeparator(locale));
  const next = Math.max(0, (Number.isFinite(current) ? current : 0) + delta);
  const factor = 10 ** fractionDigits;
  return formatInput(Math.round(next * factor) / factor, locale, fractionDigits);
}
