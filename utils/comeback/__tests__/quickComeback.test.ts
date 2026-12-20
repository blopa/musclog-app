import type { MechanicType, MuscleGroup } from '@/database/models/Exercise';
import { selectQuickComeback } from '@/utils/comeback/quickComeback';

const exercise = (
  id: string,
  exerciseOrder: number,
  muscleGroup: MuscleGroup,
  mechanicType: MechanicType = 'compound',
  exerciseId = id
) => ({ id, exerciseId, exerciseOrder, muscleGroup, mechanicType });
const set = (id: string, templateExerciseId: string, setOrder: number, setType = 'normal') => ({
  id,
  templateExerciseId,
  setOrder,
  setType,
});

describe('selectQuickComeback', () => {
  it('prefers varied compounds, keeps original order and at most one working set each', () => {
    const exercises = [
      exercise('curl', 0, 'biceps', 'isolation'),
      exercise('squat', 1, 'quads'),
      exercise('press', 2, 'chest'),
      exercise('row', 3, 'back'),
      exercise('rdl', 4, 'hamstrings'),
      exercise('legpress', 5, 'legs'),
    ];
    const sets = exercises.flatMap((row) => [
      set(row.id + '-w', row.id, 0, 'warmup'),
      set(row.id + '-1', row.id, 1),
      set(row.id + '-2', row.id, 2),
    ]);
    const result = selectQuickComeback(exercises, sets);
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
    expect(sets).toHaveLength(18);
  });

  it('excludes cardio, warm-up-only rows and duplicate movements; fills with isolations', () => {
    const exercises = [
      exercise('row', 0, 'back'),
      exercise('row-again', 1, 'back', 'compound', 'row'),
      exercise('run', 2, 'cardio', 'cardio'),
      exercise('warmup-only', 3, 'chest'),
      exercise('curl', 4, 'biceps', 'isolation'),
    ];
    const sets = exercises.map((row) =>
      set(row.id + '-1', row.id, 1, row.id === 'warmup-only' ? 'warmup' : 'normal')
    );
    expect(selectQuickComeback(exercises, sets)).toEqual({
      exerciseIds: ['row', 'curl'],
      setIds: ['row-1', 'curl-1'],
    });
  });

  it('never creates exercises or sets when a template has no working sets', () => {
    expect(selectQuickComeback([exercise('row', 0, 'back')], [])).toEqual({
      exerciseIds: [],
      setIds: [],
    });
  });
});
