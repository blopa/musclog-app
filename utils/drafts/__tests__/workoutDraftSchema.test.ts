import { workoutDraftSchema } from '@/utils/drafts/schemas';

const draft = (exercises: unknown[]) => ({
  title: 'Push day',
  description: '',
  insights: 'none',
  type: 'strength',
  days: [1],
  planIds: [],
  exercises,
});

describe('workoutDraftSchema', () => {
  it('reads an old one-summary-per-exercise row into one set per count', () => {
    const [row] = workoutDraftSchema.parse(
      draft([
        {
          id: 'ex-1',
          sets: 3,
          reps: 10,
          weight: 60,
          isBodyweight: false,
          restTimeAfter: 90,
          setType: 'normal',
          groupId: 'group-1',
          notes: 'Pause',
        },
      ])
    ).exercises;

    expect(row).toEqual({
      exerciseId: 'ex-1',
      isBodyweight: false,
      groupId: 'group-1',
      notes: 'Pause',
      sets: [
        { reps: 10, weight: 60, restTimeAfter: 90, setType: 'normal' },
        { reps: 10, weight: 60, restTimeAfter: 90, setType: 'normal' },
        { reps: 10, weight: 60, restTimeAfter: 90, setType: 'normal' },
      ],
    });
  });

  it('keeps an old summary row with no sets as an empty set list', () => {
    const [row] = workoutDraftSchema.parse(
      draft([{ id: 'ex-1', sets: 0, reps: 10, weight: 0, isBodyweight: true }])
    ).exercises as { sets: unknown[] }[];

    expect(row.sets).toEqual([]);
  });

  it('passes a current row through with each set as written', () => {
    const sets = [
      { reps: 12, weight: 40, restTimeAfter: 60, setType: 'warmup' },
      { reps: 8, weight: 60, restTimeAfter: 120, setType: 'normal' },
    ];
    const parsed = workoutDraftSchema.parse(
      draft([{ exerciseId: 'ex-1', sets, isBodyweight: false }])
    );

    expect(parsed.exercises).toEqual([{ exerciseId: 'ex-1', sets, isBodyweight: false }]);
  });

  it('keeps two rows of one exercise as two rows with their own sets', () => {
    const parsed = workoutDraftSchema.parse(
      draft([
        { exerciseId: 'ex-1', isBodyweight: false, sets: [{ reps: 3, weight: 140 }] },
        {
          exerciseId: 'ex-1',
          isBodyweight: false,
          sets: [
            { reps: 15, weight: 60 },
            { reps: 15, weight: 60 },
          ],
        },
      ])
    );

    expect(parsed.exercises.map((row) => row.sets.length)).toEqual([1, 2]);
    expect(parsed.exercises.map((row) => row.exerciseId)).toEqual(['ex-1', 'ex-1']);
  });

  it('rejects an old row whose set count is not a whole number of sets', () => {
    expect(() =>
      workoutDraftSchema.parse(
        draft([{ id: 'ex-1', sets: 2.5, reps: 10, weight: 0, isBodyweight: false }])
      )
    ).toThrow();
  });

  it('rejects a row with neither the current nor the old shape', () => {
    expect(() => workoutDraftSchema.parse(draft([{ label: 'Squat' }]))).toThrow();
  });
});
