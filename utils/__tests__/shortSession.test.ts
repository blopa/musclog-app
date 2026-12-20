import type { MechanicType, MuscleGroup } from '@/database/models/Exercise';
import {
  canShortenWorkout,
  planSession,
  selectQuickSession,
  selectTimedSession,
  shortSession,
  type ShortSessionExercise,
  type ShortSessionSet,
  ShortSessionUnavailableError,
} from '@/utils/shortSession';

const exercise = (
  id: string,
  exerciseOrder: number,
  muscleGroup: MuscleGroup,
  mechanicType: MechanicType = 'compound',
  exerciseId = id
): ShortSessionExercise => ({ id, exerciseId, exerciseOrder, mechanicType, muscleGroup });

const set = (
  id: string,
  templateExerciseId: string,
  setOrder: number,
  setType = 'normal',
  restTimeAfter?: number
): ShortSessionSet => ({ id, templateExerciseId, setOrder, setType, restTimeAfter });

const rows: ShortSessionExercise[] = [
  exercise('a', 0, 'legs'),
  exercise('b', 1, 'chest'),
  exercise('c', 2, 'biceps', 'isolation'),
];
const sets: ShortSessionSet[] = rows.flatMap(({ id }) => [
  set(id + 'w', id, 0, 'warmup'),
  ...[1, 2, 3].map((setOrder) => set(id + setOrder, id, setOrder, 'normal', 90)),
]);

describe('selectTimedSession', () => {
  it('keeps prescribed warmups and never modifies a template or invents exercises', () => {
    const result = selectTimedSession(rows, sets, 10);
    expect(result.exerciseIds[0]).toBe('a');
    expect(result.setIds).toContain('aw');
    expect(result.setIds).toContain('a1');
    expect(result.setIds.every((id) => sets.some((s) => s.id === id))).toBe(true);
    expect(sets).toHaveLength(12);
  });

  it('fits more actual working sets into longer budgets', () => {
    expect(selectTimedSession(rows, sets, 30).setIds.length).toBeGreaterThan(
      selectTimedSession(rows, sets, 10).setIds.length
    );
  });

  it('preserves a viable warmup and first working set even if rest exceeds budget', () => {
    const long = sets.map((item) => ({ ...item, restTimeAfter: 900 }));
    expect(selectTimedSession(rows, long, 10).setIds).toEqual(['aw', 'a1']);
  });

  it('returns no selection when no working sets exist', () => {
    expect(selectTimedSession(rows, [], 10).exerciseIds).toEqual([]);
  });
});

describe('selectQuickSession', () => {
  it('prefers varied compounds, keeps original order and at most one working set each', () => {
    const exercises = [
      exercise('curl', 0, 'biceps', 'isolation'),
      exercise('squat', 1, 'quads'),
      exercise('press', 2, 'chest'),
      exercise('row', 3, 'back'),
      exercise('rdl', 4, 'hamstrings'),
      exercise('legpress', 5, 'legs'),
    ];
    const quickSets = exercises.flatMap((row) => [
      set(row.id + '-w', row.id, 0, 'warmup'),
      set(row.id + '-1', row.id, 1),
      set(row.id + '-2', row.id, 2),
    ]);
    const result = selectQuickSession(exercises, quickSets);
    expect(result.exerciseIds).toEqual(['squat', 'press', 'row', 'rdl']);
    expect(result.setIds).toEqual([
      'squat-w',
      'squat-1',
      'press-w',
      'press-1',
      'row-w',
      'row-1',
      'rdl-w',
      'rdl-1',
    ]);
    expect(quickSets).toHaveLength(18);
  });

  it('excludes cardio, warm-up-only rows and duplicate movements; fills with isolations', () => {
    const exercises = [
      exercise('row', 0, 'back'),
      exercise('row-again', 1, 'back', 'compound', 'row'),
      exercise('run', 2, 'cardio', 'cardio'),
      exercise('warmup-only', 3, 'chest'),
      exercise('curl', 4, 'biceps', 'isolation'),
    ];
    const quickSets = exercises.map((row) =>
      set(row.id + '-1', row.id, 1, row.id === 'warmup-only' ? 'warmup' : 'normal')
    );
    expect(selectQuickSession(exercises, quickSets)).toEqual({
      exerciseIds: ['row', 'curl'],
      setIds: ['row-1', 'curl-1'],
    });
  });

  it('never creates exercises or sets when a template has no working sets', () => {
    expect(selectQuickSession([exercise('row', 0, 'back')], [])).toEqual({
      exerciseIds: [],
      setIds: [],
    });
  });
});

describe('shortSession', () => {
  it('is a quick comeback without a time budget and an adaptive variant with one', () => {
    expect(shortSession('Upper').variant).toBe('quick_comeback');
    expect(shortSession('Upper', 20).variant).toBe('adaptive_20');
  });

  it('selects through the same rules as the functions it wraps', () => {
    expect(shortSession('Upper', 10).select(rows, sets)).toEqual(
      selectTimedSession(rows, sets, 10)
    );
    expect(shortSession('Upper').select(rows, sets)).toEqual(selectQuickSession(rows, sets));
  });
});

describe('planSession', () => {
  const planRows = rows.map((row) => ({ ...row, groupId: 'superset' }));
  const movements = new Map(rows.map((row) => [row.exerciseId, row]));
  const dropSets = sets.map((item) =>
    item.setType === 'warmup' ? item : { ...item, setType: 'drop' }
  );
  const plan = (short?: ReturnType<typeof shortSession>, from = dropSets) =>
    planSession({
      templateName: 'Full body',
      rows: planRows,
      exercisesById: movements,
      sets: from,
      short,
    });

  it('writes a full session as the template has it', () => {
    const session = plan();

    expect(session.name).toBe('Full body');
    expect(session.variant).toBeUndefined();
    expect(session.exercises.map((entry) => entry.groupId)).toEqual([
      'superset',
      'superset',
      'superset',
    ]);
    expect(session.sets.map((entry) => entry.setType)).toEqual(
      dropSets.map((item) => item.setType)
    );
  });

  it('writes a short session without supersets, keeping warm-ups and flattening the rest', () => {
    const session = plan(shortSession('Quick'));

    expect(session.name).toBe('Quick');
    expect(session.variant).toBe('quick_comeback');
    expect(session.exercises.every((entry) => entry.groupId === undefined)).toBe(true);
    expect(session.sets.map((entry) => [entry.source.id, entry.setType])).toEqual([
      ['aw', 'warmup'],
      ['a1', 'normal'],
      ['bw', 'warmup'],
      ['b1', 'normal'],
      ['cw', 'warmup'],
      ['c1', 'normal'],
    ]);
  });

  it('refuses a short session with no working sets', () => {
    expect(() => plan(shortSession('Quick'), [])).toThrow(ShortSessionUnavailableError);
  });
});

describe('canShortenWorkout', () => {
  it('allows strength-style workouts and treats a missing type as strength', () => {
    expect(canShortenWorkout('strength')).toBe(true);
    expect(canShortenWorkout(undefined)).toBe(true);
    expect(canShortenWorkout('cardio')).toBe(false);
  });
});
