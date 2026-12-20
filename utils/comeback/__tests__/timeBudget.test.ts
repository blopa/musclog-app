import { selectTimeBudget } from '@/utils/comeback/timeBudget';
import type { Candidate, TemplateSet } from '@/utils/comeback/quickComeback';

const rows: Candidate[] = [
  { id: 'a', exerciseId: 'squat', exerciseOrder: 0, mechanicType: 'compound', muscleGroup: 'legs' },
  {
    id: 'b',
    exerciseId: 'press',
    exerciseOrder: 1,
    mechanicType: 'compound',
    muscleGroup: 'chest',
  },
  {
    id: 'c',
    exerciseId: 'curl',
    exerciseOrder: 2,
    mechanicType: 'isolation',
    muscleGroup: 'biceps',
  },
];
const sets: TemplateSet[] = rows.flatMap(({ id }) => [
  { id: id + 'w', templateExerciseId: id, setOrder: 0, setType: 'warmup' },
  ...[1, 2, 3].map((setOrder) => ({
    id: id + setOrder,
    templateExerciseId: id,
    setOrder,
    restTimeAfter: 90,
  })),
]);

it('keeps prescribed warmups and never modifies a template or invents exercises', () => {
  const result = selectTimeBudget(rows, sets, 10);
  expect(result.exerciseIds[0]).toBe('a');
  expect(result.setIds).toContain('aw');
  expect(result.setIds).toContain('a1');
  expect(result.setIds.every((id) => sets.some((s) => s.id === id))).toBe(true);
  expect(sets).toHaveLength(12);
});

it('fits more actual working sets into longer budgets', () => {
  expect(selectTimeBudget(rows, sets, 30).setIds.length).toBeGreaterThan(
    selectTimeBudget(rows, sets, 10).setIds.length
  );
});

it('preserves a viable warmup and first working set even if rest exceeds budget', () => {
  const long = sets.map((set) => ({ ...set, restTimeAfter: 900 }));
  const result = selectTimeBudget(rows, long, 10);
  expect(result.setIds).toEqual(['aw', 'a1']);
  expect(result.estimatedSeconds).toBeGreaterThan(600);
});

it('returns no selection when no working sets exist', () => {
  expect(selectTimeBudget(rows, [], 10).exerciseIds).toEqual([]);
});
