import type { Units } from '@/constants/settings';
import type { ParsedWorkout } from '@/utils/coachAI';
import { displayToKg } from '@/utils/unitConversion';

import { buildImportKey, createImportKeyNumbering } from './importKey';
import { parseImportDate } from './parseDate';
import {
  MAX_IMPORT_REPS,
  MAX_IMPORT_SET_SECONDS,
  MAX_IMPORT_WEIGHT_KG,
  parseImportNumber,
} from './parseNumber';
import { compareByStart, joinNotes } from './sessions';
import type {
  ImportedExerciseBlock,
  ImportedSession,
  ImportedSet,
  SkippedRow,
  SkipReason,
  WorkoutImportResult,
} from './types';

type SessionDraft = Omit<ImportedSession, 'importKey'> & { rawStart: string };

export function pastedWorkoutsToImport(
  workouts: ParsedWorkout[],
  now: Date,
  units: Units
): WorkoutImportResult {
  if (workouts.length === 0) {
    return { ok: false, failure: 'empty' };
  }

  const skipped: SkippedRow[] = [];
  const drafts: SessionDraft[] = [];
  workouts.forEach((workout, index) => {
    const line = index + 1;
    const draft = toDraft(workout, now, units, (reason) => skipped.push({ line, reason }));
    if (draft) {
      drafts.push(draft);
    }
  });

  if (drafts.length === 0) {
    return { ok: false, failure: 'noRows' };
  }

  drafts.sort(compareByStart);
  const numberKey = createImportKeyNumbering();
  const sessions = drafts.map(({ rawStart, ...session }) => ({
    ...session,
    importKey: numberKey(buildImportKey('pasted', rawStart, session.name)),
  }));

  return { ok: true, source: 'pasted', weightUnitStated: true, sessions, skipped };
}

function toDraft(
  workout: ParsedWorkout,
  now: Date,
  units: Units,
  skip: (reason: SkipReason) => void
): SessionDraft | null {
  const rawStart = textOf(workout.date);
  const date = parseImportDate(rawStart, now);
  if (date.kind !== 'ok') {
    skip(date.kind);
    return null;
  }

  const listed = Array.isArray(workout.exercises) ? workout.exercises : [];
  if (listed.length === 0) {
    skip('noExercise');
    return null;
  }

  const blocks = new Map<string, ImportedExerciseBlock>();
  for (const exercise of listed) {
    const name = textOf(exercise.name);
    if (name === '') {
      skip('noExercise');
      continue;
    }

    const sets = readSets(exercise.sets, units, skip);
    if (sets.length === 0) {
      continue;
    }

    const block = blocks.get(name);
    if (block) {
      block.category ??= textOf(exercise.muscleGroup) || null;
      block.sets.push(...sets);
    } else {
      blocks.set(name, {
        name,
        category: textOf(exercise.muscleGroup) || null,
        notes: null,
        supersetKey: null,
        sets,
      });
    }
  }

  if (blocks.size === 0) {
    return null;
  }

  return {
    rawStart,
    source: 'pasted',
    name: textOf(workout.title),
    day: date.day,
    startMinutes: date.startMinutes,
    durationSeconds: readDurationSeconds(workout.duration),
    notes: joinNotes([textOf(workout.description) || null]),
    exercises: [...blocks.values()],
    cardio: [],
  };
}

function readSets(
  sets: ParsedWorkout['exercises'][number]['sets'] | undefined,
  units: Units,
  skip: (reason: SkipReason) => void
): ImportedSet[] {
  const listed = Array.isArray(sets) ? sets : [];
  if (listed.length === 0) {
    skip('nothingMeasured');
    return [];
  }

  return listed.flatMap((set): ImportedSet[] => {
    const reps = readAmount(set?.reps, MAX_IMPORT_REPS);
    const weightKg = readWeightKg(set?.weight, set?.weightUnit, units);
    if (reps === null || weightKg === null) {
      skip('outOfRange');
      return [];
    }

    const wholeReps = Math.round(reps);
    if (wholeReps <= 0 && weightKg <= 0) {
      skip('nothingMeasured');
      return [];
    }

    return [
      {
        setType: 'normal',
        reps: wholeReps,
        weightKg,
        rpe: null,
        durationSeconds: null,
        distanceM: null,
      },
    ];
  });
}

function readWeightKg(raw: unknown, unit: unknown, units: Units): number | null {
  const written = readAmount(raw, Number.MAX_SAFE_INTEGER);
  if (written === null) {
    return null;
  }

  const writtenUnits: Units = unit === 'lbs' ? 'imperial' : unit === 'kg' ? 'metric' : units;
  const weightKg = displayToKg(written, writtenUnits);
  return weightKg <= MAX_IMPORT_WEIGHT_KG ? weightKg : null;
}

function readAmount(raw: unknown, max: number): number | null {
  if (raw === undefined || raw === null || raw === '') {
    return 0;
  }

  const value = typeof raw === 'string' ? parseImportNumber(raw) : raw;
  return typeof value === 'number' && value >= 0 && value <= max ? value : null;
}

function readDurationSeconds(minutes: unknown): number | null {
  const seconds = typeof minutes === 'number' ? Math.round(minutes * 60) : 0;
  return seconds > 0 && seconds <= MAX_IMPORT_SET_SECONDS ? seconds : null;
}

function textOf(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}
