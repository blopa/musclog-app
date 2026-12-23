import type { Units } from '@/constants/settings';
import type { ParsedWorkout } from '@/utils/coachAI';

import {
  LB_TO_KG,
  MAX_IMPORT_REPS,
  MAX_IMPORT_WEIGHT_KG,
  parseImportNumber,
  weightUnitFromText,
} from './parseNumber';
import { emptyDraft, type RowDraft } from './rows';
import { collectWorkoutSessions } from './sessions';
import type { WorkoutImportResult } from './types';

export function pastedWorkoutsToImport(
  workouts: ParsedWorkout[],
  now: Date,
  units: Units
): WorkoutImportResult {
  if (workouts.length === 0) {
    return { ok: false, failure: 'empty' };
  }

  const drafts = workouts.flatMap((workout, index) => workoutToDrafts(workout, index + 1, units));
  const { sessions, skipped } = collectWorkoutSessions('pasted', drafts, now);
  if (sessions.length === 0) {
    return { ok: false, failure: 'noRows' };
  }

  return { ok: true, source: 'pasted', weightUnitStated: true, sessions, skipped };
}

function workoutToDrafts(workout: ParsedWorkout, line: number, units: Units): RowDraft[] {
  const base: RowDraft = {
    ...emptyDraft(line),
    startRaw: textOf(workout.date),
    workoutName: textOf(workout.title),
    sessionTag: String(line),
    sessionNotes: textOf(workout.description) || null,
    sessionDurationSeconds:
      typeof workout.duration === 'number' ? Math.round(workout.duration * 60) : null,
  };

  const listed = Array.isArray(workout.exercises) ? workout.exercises : [];
  if (listed.length === 0) {
    return [base];
  }

  return listed.flatMap((exercise): RowDraft[] => {
    const exerciseName = textOf(exercise.name);
    if (exerciseName === '') {
      return [base];
    }

    const category = textOf(exercise.muscleGroup) || null;
    const sets = Array.isArray(exercise.sets) ? exercise.sets : [];
    if (sets.length === 0) {
      return [{ ...base, exerciseName, category }];
    }

    return sets.map((set) => {
      const reps = readAmount(set?.reps, MAX_IMPORT_REPS);
      const weightKg = readWeightKg(set?.weight, set?.weightUnit, units);
      if (reps === null || weightKg === null) {
        return { ...base, exerciseName, category, fault: true };
      }

      return { ...base, exerciseName, category, reps: Math.round(reps), weightKg };
    });
  });
}

function readWeightKg(raw: unknown, unit: unknown, units: Units): number | null {
  const written = readAmount(raw, Number.MAX_SAFE_INTEGER);
  if (written === null) {
    return null;
  }

  const resolved =
    (typeof unit === 'string' ? weightUnitFromText(unit) : null) ??
    (units === 'imperial' ? 'lbs' : 'kg');
  const weightKg = resolved === 'lbs' ? written * LB_TO_KG : written;
  return weightKg <= MAX_IMPORT_WEIGHT_KG ? weightKg : null;
}

function readAmount(raw: unknown, max: number): number | null {
  if (raw === undefined || raw === null || raw === '') {
    return 0;
  }

  const value = typeof raw === 'string' ? parseImportNumber(raw) : raw;
  return typeof value === 'number' && value >= 0 && value <= max ? value : null;
}

function textOf(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}
