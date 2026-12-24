import { buildExerciseGroupRows } from '@/components/modals/exerciseGroupRows';

type Exercise = { id: string; muscleGroup: string };

const exercises: Exercise[] = [
  { id: 'e1', muscleGroup: 'legs' },
  { id: 'e2', muscleGroup: 'chest' },
  { id: 'e3', muscleGroup: 'legs' },
  { id: 'e4', muscleGroup: 'back' },
  { id: 'e5', muscleGroup: 'legs' },
];

describe('buildExerciseGroupRows', () => {
  it('returns an empty list for no exercises', () => {
    expect(buildExerciseGroupRows([], {})).toEqual([]);
  });

  it('sorts groups by name', () => {
    const rows = buildExerciseGroupRows(exercises, {});
    const headers = rows.flatMap((row) => (row.kind === 'header' ? [row.group] : []));

    expect(headers).toEqual(['back', 'chest', 'legs']);
  });

  it('yields only the header with the full member count for a closed group', () => {
    const rows = buildExerciseGroupRows(exercises, {});

    expect(rows).toEqual([
      { kind: 'header', key: 'group-back', group: 'back', count: 1, isOpen: false },
      { kind: 'header', key: 'group-chest', group: 'chest', count: 1, isOpen: false },
      { kind: 'header', key: 'group-legs', group: 'legs', count: 3, isOpen: false },
    ]);
  });

  it('treats an unlisted group as closed', () => {
    const rows = buildExerciseGroupRows(exercises, { legs: false });
    const legs = rows.find((row) => row.kind === 'header' && row.group === 'legs');

    expect(legs).toEqual({
      kind: 'header',
      key: 'group-legs',
      group: 'legs',
      count: 3,
      isOpen: false,
    });
    expect(rows.filter((row) => row.kind === 'exercise')).toEqual([]);
  });

  it('yields the header then one exercise row per member in input order for an open group', () => {
    const rows = buildExerciseGroupRows(exercises, { legs: true });
    const legsRows = rows.slice(
      rows.findIndex((row) => row.kind === 'header' && row.group === 'legs')
    );

    expect(legsRows).toEqual([
      { kind: 'header', key: 'group-legs', group: 'legs', count: 3, isOpen: true },
      { kind: 'exercise', key: 'e1', exercise: exercises[0], index: 0, isLast: false },
      { kind: 'exercise', key: 'e3', exercise: exercises[2], index: 1, isLast: false },
      { kind: 'exercise', key: 'e5', exercise: exercises[4], index: 2, isLast: true },
    ]);
  });

  it('marks only the last member of an open group as last', () => {
    const rows = buildExerciseGroupRows(exercises, { legs: true, chest: true });
    const exerciseRows = rows.flatMap((row) => (row.kind === 'exercise' ? [row] : []));

    expect(exerciseRows.filter((row) => row.isLast).map((row) => row.key)).toEqual(['e2', 'e5']);
  });

  it('gives every row a unique key', () => {
    const rows = buildExerciseGroupRows(exercises, { back: true, chest: true, legs: true });
    const keys = rows.map((row) => row.key);

    expect(new Set(keys).size).toBe(keys.length);
  });
});
