import { forgetExerciseCatalogueSync } from '@/database/exerciseCatalogueSyncState';
import { ExerciseService } from '@/database/services/ExerciseService';

jest.mock('@nozbe/watermelondb', () => ({
  Q: {
    where: (field: string, condition: unknown) => ({ field, condition }),
    eq: (value: unknown) => value,
  },
}));

jest.mock('@/database/models/Exercise', () => ({ __esModule: true, default: class {} }));
jest.mock('@/database/models/ExerciseAlias', () => ({ __esModule: true, default: class {} }));

jest.mock('@/database/exerciseCatalogueSyncState', () => ({
  forgetExerciseCatalogueSync: jest.fn(async () => undefined),
}));

jest.mock('@/database/exerciseSearchCondition', () => ({
  exerciseSearchCondition: jest.fn(() => null),
}));

jest.mock('@/data/exerciseCatalogue', () => ({
  getAllLocaleExerciseNamesBySlug: () => new Map(),
}));

jest.mock('@/database/database-instance', () => ({
  database: {
    get: jest.fn(),
    write: jest.fn(async (callback: () => Promise<unknown>) => callback()),
    batch: jest.fn(async () => undefined),
  },
}));

const { database } = jest.requireMock('@/database/database-instance') as {
  database: { get: jest.Mock };
};

function exerciseWithSource(source: string) {
  const exercise: any = {
    id: 'ex-1',
    deletedAt: null,
    description: '',
    source,
    update: jest.fn(async (updater: (record: any) => void) => updater(exercise)),
  };
  database.get.mockReturnValue({ find: jest.fn(async () => exercise) });
  return exercise;
}

beforeEach(() => {
  jest.clearAllMocks();
});

describe('ExerciseService.updateExercise and the catalogue sync record', () => {
  it('forgets the recorded catalogue sync when a built-in exercise is edited', async () => {
    const exercise = exerciseWithSource('app');

    await ExerciseService.updateExercise('ex-1', { description: 'edited' });

    expect(forgetExerciseCatalogueSync).toHaveBeenCalledTimes(1);
    expect(exercise.description).toBe('edited');
  });

  it('keeps the recorded catalogue sync when a user exercise is edited', async () => {
    const exercise = exerciseWithSource('user');

    await ExerciseService.updateExercise('ex-1', { description: 'edited' });

    expect(forgetExerciseCatalogueSync).not.toHaveBeenCalled();
    expect(exercise.description).toBe('edited');
  });
});
