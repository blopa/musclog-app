import type { CardioActivity } from '@/utils/cardioEnergy';

export type CsvImportSource = 'strong' | 'hevy' | 'fitnotes' | 'fitnotes2';
export type WorkoutImportSource = CsvImportSource | 'pasted';
export type ImportWeightUnit = 'kg' | 'lbs';
export type ImportedSetType = 'normal' | 'warmup' | 'failure' | 'drop_set';

export interface ImportedSet {
  setNote?: string;
  setType: ImportedSetType;
  reps: number;
  weightKg: number;
  rpe: number | null;
  durationSeconds: number | null;
  distanceM: number | null;
}

export interface ImportedExerciseBlock {
  name: string;
  category: string | null;
  notes: string | null;
  supersetKey: string | null;
  sets: ImportedSet[];
}

export interface ImportedCardio {
  name: string;
  activity: CardioActivity;
  distanceM: number;
  durationSeconds: number | null;
  notes: string | null;
}

export interface ImportedSession {
  importKey: string;
  source: WorkoutImportSource;
  name: string;
  day: string;
  startMinutes: number | null;
  durationSeconds: number | null;
  notes: string | null;
  exercises: ImportedExerciseBlock[];
  cardio: ImportedCardio[];
}

export type SkipReason = 'badDate' | 'futureDate' | 'noExercise' | 'nothingMeasured' | 'outOfRange';

export interface SkippedRow {
  line: number;
  reason: SkipReason;
}

export type ImportFailure = 'empty' | 'unknownFormat' | 'noRows';

export type WorkoutImportResult =
  | {
      ok: true;
      source: WorkoutImportSource;
      weightUnitStated: boolean;
      sessions: ImportedSession[];
      skipped: SkippedRow[];
    }
  | { ok: false; failure: ImportFailure };

export interface ImportSummary {
  batchId: string;
  sessionsImported: number;
  sessionsAlreadyHere: number;
  setsImported: number;
  cardioImported: number;
  exercisesCreated: number;
  exercisesSkipped: number;
  timedSets: number;
}
