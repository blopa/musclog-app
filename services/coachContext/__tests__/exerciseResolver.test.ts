import { fetchMapByIds } from '@/database/queryByIds';
import { lexicalExerciseMatch, resolveExercise } from '@/services/coachContext/exerciseResolver';
import {
  resetExerciseVectorsForTests,
  setExerciseVectorsForTests,
} from '@/services/coachContext/exerciseVectors';

const mockRows: Record<string, unknown[]> = {};

jest.mock('@/database/database-instance', () => ({
  database: {
    get: (table: string) => ({
      query: () => ({ fetch: () => Promise.resolve(mockRows[table] ?? []) }),
    }),
  },
}));

jest.mock('@/database/queryByIds', () => ({ fetchMapByIds: jest.fn() }));

jest.mock('@/data/exerciseCatalogue', () => ({
  getAllLocaleExerciseNamesBySlug: () =>
    new Map([['bench-press', ['Bench Press', 'Press de banca']]]),
}));

const benchRow = { id: 'fx-bench-press', name: 'Bench Press', source: 'app', deletedAt: undefined };
const squatRow = { id: 'fx-squat', name: 'Squat', source: 'app', deletedAt: undefined };
const deletedRow = { id: 'fx-row-deleted', name: 'Deleted Row', source: 'app', deletedAt: 5 };

beforeEach(() => {
  mockRows.exercises = [
    benchRow,
    squatRow,
    deletedRow,
    { id: 'fx-press', name: 'Press', source: 'app', deletedAt: undefined },
    { id: 'fx-row-a', name: 'Cable Row', source: 'app', deletedAt: undefined },
    { id: 'fx-row-b', name: 'Cable Row', source: 'app', deletedAt: undefined },
    { id: 'user-1', name: 'Sled Push', source: 'user', deletedAt: undefined },
    { id: 'user-dead', name: 'Old Lift', source: 'user', deletedAt: 9 },
  ];
  mockRows.exercise_aliases = [
    { exerciseId: 'fx-squat', alias: 'Sentadilla trasera', deletedAt: undefined },
    { exerciseId: 'fx-squat', alias: 'Old alias', deletedAt: 3 },
  ];
  jest.mocked(fetchMapByIds).mockResolvedValue(new Map());
});

afterEach(() => {
  resetExerciseVectorsForTests();
  jest.clearAllMocks();
});

const candidates = [
  { id: 'fx-bench-press', names: ['Bench Press', 'Press de banca'] },
  { id: 'fx-press', names: ['Press'] },
  { id: 'fx-squat', names: ['Squat', 'Sentadilla trasera'] },
  { id: 'fx-row-a', names: ['Cable Row'] },
  { id: 'fx-row-b', names: ['Cable Row'] },
];

describe('lexicalExerciseMatch', () => {
  it('returns the single exercise an exact name names', () => {
    expect(lexicalExerciseMatch('how do I bench press today', candidates)).toBe('fx-bench-press');
  });

  it('returns null when the name names several exercises', () => {
    expect(lexicalExerciseMatch('cable row', candidates)).toBeNull();
  });

  it('prefers the longest n-gram over a shorter one', () => {
    expect(lexicalExerciseMatch('bench press', candidates)).toBe('fx-bench-press');
  });

  it('matches a name in another bundled language', () => {
    expect(lexicalExerciseMatch('press de banca', candidates)).toBe('fx-bench-press');
  });

  it('returns null when nothing matches', () => {
    expect(lexicalExerciseMatch('good morning', candidates)).toBeNull();
  });
});

describe('resolveExercise lexical path', () => {
  it('matches a single exercise by its stored name', async () => {
    await expect(
      resolveExercise({ message: 'bench press', language: 'en-US', embedding: null })
    ).resolves.toEqual({ exerciseId: 'fx-bench-press', name: 'Bench Press', score: 1 });
  });

  it('returns null for an ambiguous name', async () => {
    await expect(
      resolveExercise({ message: 'cable row', language: 'en-US', embedding: null })
    ).resolves.toBeNull();
  });

  it('matches a user alias', async () => {
    await expect(
      resolveExercise({ message: 'sentadilla trasera', language: 'es-ES', embedding: null })
    ).resolves.toEqual({ exerciseId: 'fx-squat', name: 'Squat', score: 1 });
  });

  it('matches a custom exercise name', async () => {
    await expect(
      resolveExercise({ message: 'sled push', language: 'en-US', embedding: null })
    ).resolves.toEqual({ exerciseId: 'user-1', name: 'Sled Push', score: 1 });
  });

  it('ignores deleted exercises and deleted aliases', async () => {
    await expect(
      resolveExercise({ message: 'deleted row', language: 'en-US', embedding: null })
    ).resolves.toBeNull();
    await expect(
      resolveExercise({ message: 'old alias', language: 'en-US', embedding: null })
    ).resolves.toBeNull();
    await expect(
      resolveExercise({ message: 'old lift', language: 'en-US', embedding: null })
    ).resolves.toBeNull();
  });
});

describe('resolveExercise vector path', () => {
  it('returns the confident live neighbour with its stored name', async () => {
    setExerciseVectorsForTests({
      dim: 2,
      ids: ['fx-bench-press', 'fx-squat'],
      data: new Float32Array([1, 0, 0, 1]),
    });
    jest.mocked(fetchMapByIds).mockResolvedValue(new Map([['fx-bench-press', benchRow]]));

    await expect(
      resolveExercise({ message: 'hello', language: 'en-US', embedding: [1, 0] })
    ).resolves.toEqual({ exerciseId: 'fx-bench-press', name: 'Bench Press', score: 1 });
  });

  it('falls through to the lexical path when the score is below the minimum', async () => {
    setExerciseVectorsForTests({
      dim: 2,
      ids: ['fx-bench-press', 'fx-squat'],
      data: new Float32Array([1, 0, 0, 1]),
    });

    await expect(
      resolveExercise({ message: 'hello', language: 'en-US', embedding: [1, 1] })
    ).resolves.toBeNull();
    await expect(
      resolveExercise({ message: 'squat', language: 'en-US', embedding: [1, 1] })
    ).resolves.toEqual({ exerciseId: 'fx-squat', name: 'Squat', score: 1 });
    expect(fetchMapByIds).not.toHaveBeenCalled();
  });

  it('falls through when the top two neighbours are tied', async () => {
    setExerciseVectorsForTests({
      dim: 2,
      ids: ['fx-bench-press', 'fx-squat'],
      data: new Float32Array([1, 0, 0.99995, 0.01]),
    });

    await expect(
      resolveExercise({ message: 'hello', language: 'en-US', embedding: [1, 0] })
    ).resolves.toBeNull();
    expect(fetchMapByIds).not.toHaveBeenCalled();
  });

  it('falls through to the lexical path when the winner is deleted', async () => {
    setExerciseVectorsForTests({
      dim: 2,
      ids: ['fx-row-deleted', 'fx-squat'],
      data: new Float32Array([1, 0, 0, 1]),
    });
    jest.mocked(fetchMapByIds).mockResolvedValue(new Map([['fx-row-deleted', deletedRow]]));

    await expect(
      resolveExercise({ message: 'squat', language: 'en-US', embedding: [1, 0] })
    ).resolves.toEqual({ exerciseId: 'fx-squat', name: 'Squat', score: 1 });
  });

  it('uses the lexical path when no index is loaded', async () => {
    await expect(
      resolveExercise({ message: 'Sentadilla trasera', language: 'es-ES', embedding: [1, 0] })
    ).resolves.toEqual({ exerciseId: 'fx-squat', name: 'Squat', score: 1 });
  });
});
