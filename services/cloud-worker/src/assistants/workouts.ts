import { EXERCISES, smallBucket } from '../../../../utils/cloud/documentKeys';
import type { DocumentRows, SyncRow } from '../../../../utils/cloud/documentRows';
import type { DocumentStore } from '../documentStore';
import { figure, isLive, oneDecimal, wallClock, words } from '../rows';

const BUILT_IN = 'fx-';
const MINUTE_MS = 60_000;

export interface DoneSet {
  kg: number;
  reps: number;
  repsInReserve?: number;
}

export interface DoneExercise {
  name: string;
  notes: string;
  sets: DoneSet[];
}

export interface Session {
  day: string;
  time: string;
  name: string;
  notes: string;
  minutes: number | null;
  volumeKg: number;
  activity: string;
  distanceKm: number | null;
  exercises: DoneExercise[];
}

const liveRows = (rows: DocumentRows, table: string): SyncRow[] =>
  (rows[table] ?? []).filter(isLive);

const builtInName = (id: string): string => id.slice(BUILT_IN.length).replace(/_/g, ' ');

const isWorkingSet = (row: SyncRow): boolean =>
  row.completion_status === 'performed' && row.set_type !== 'warmup';

function readSets(rows: DocumentRows): Map<string, DoneSet[]> {
  const byExercise = new Map<string, DoneSet[]>();
  const inOrder = liveRows(rows, 'workout_log_sets')
    .filter(isWorkingSet)
    .sort((a, b) => figure(a, 'set_order') - figure(b, 'set_order'));

  for (const row of inOrder) {
    const exercise = words(row, 'log_exercise_id');
    const sets = byExercise.get(exercise) ?? [];
    sets.push({
      kg: figure(row, 'weight'),
      reps: figure(row, 'reps'),
      ...(row.rir_recorded ? { repsInReserve: figure(row, 'reps_in_reserve') } : {}),
    });
    byExercise.set(exercise, sets);
  }

  return byExercise;
}

function readSession(rows: DocumentRows, names: ReadonlyMap<string, string>): Session | null {
  const log = liveRows(rows, 'workout_logs')[0];

  if (!log) {
    return null;
  }

  const sets = readSets(rows);
  const { day, time } = wallClock(log, 'started_at');
  const lasted = figure(log, 'completed_at') - figure(log, 'started_at');

  return {
    day,
    time,
    name: words(log, 'workout_name'),
    notes: words(log, 'notes'),
    minutes: lasted > 0 ? Math.round(lasted / MINUTE_MS) : null,
    volumeKg: figure(log, 'total_volume'),
    activity: words(log, 'activity'),
    distanceKm: log.distance_m == null ? null : oneDecimal(figure(log, 'distance_m') / 1000),
    exercises: liveRows(rows, 'workout_log_exercises')
      .sort((a, b) => figure(a, 'exercise_order') - figure(b, 'exercise_order'))
      .flatMap((row) => {
        const done = sets.get(row.id);
        const id = words(row, 'exercise_id');
        const name = names.get(id) ?? (id.startsWith(BUILT_IN) ? builtInName(id) : 'Exercise');

        return done ? [{ name, notes: words(row, 'notes'), sets: done }] : [];
      }),
  };
}

export class Workouts {
  constructor(private readonly documents: Pick<DocumentStore, 'read' | 'readWorkouts'>) {}

  async between(fromDay: string, toDay: string, limit: number): Promise<Session[]> {
    const stored = await this.documents.readWorkouts(fromDay, toDay, limit);
    const names = await this.ownNames(stored);

    return stored
      .flatMap((rows) => readSession(rows, names) ?? [])
      .sort((a, b) => `${b.day}${b.time}`.localeCompare(`${a.day}${a.time}`));
  }

  private async ownNames(stored: readonly DocumentRows[]): Promise<Map<string, string>> {
    const ids = stored
      .flatMap((rows) => liveRows(rows, 'workout_log_exercises'))
      .map((row) => words(row, 'exercise_id'))
      .filter((id) => !id.startsWith(BUILT_IN));

    if (ids.length === 0) {
      return new Map();
    }

    const buckets = await this.documents.read(
      [...new Set(ids.map(smallBucket))].map((key) => ({ kind: EXERCISES, key }))
    );

    return new Map(
      buckets.flatMap((rows) => (rows.exercises ?? []).map((row) => [row.id, words(row, 'name')]))
    );
  }
}
