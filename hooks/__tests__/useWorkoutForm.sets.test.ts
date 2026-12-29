/**
 * @jest-environment jsdom
 */

import { act, renderHook, waitFor } from '@testing-library/react';

import { database } from '@/database';
import Exercise from '@/database/models/Exercise';
import { WorkoutPlanRepository } from '@/database/repositories/WorkoutPlanRepository';
import { WorkoutTemplateService } from '@/database/services/WorkoutTemplateService';
import { useWorkoutForm } from '@/hooks/useWorkoutForm';
import * as workoutUtils from '@/utils/workout';
import type { TemplateSetDetail } from '@/utils/workout';

// Mock dependencies
// Only `Alert` is stubbed: the rest of the module has to stay real because NativeWind's
// JSX runtime (pulled in through ConfettiInteractionsContext) reads `Appearance` at import.
jest.mock('react-native', () => ({
  ...jest.requireActual('react-native'),
  Alert: {
    alert: jest.fn(),
  },
}));

const mockRouterBack = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({
    back: mockRouterBack,
  }),
}));

const mockTranslate = (key: string, defaultValue?: string) => defaultValue || key;
jest.mock('react-i18next', () => ({
  // `lang/lang.ts` loads for real further down the graph and calls
  // `i18n.use(initReactI18next)`, which throws on an undefined module.
  initReactI18next: jest.requireActual('react-i18next').initReactI18next,
  useTranslation: () => ({
    t: mockTranslate,
  }),
}));

jest.mock('../../database', () => ({
  database: {
    get: jest.fn(() => ({
      find: jest.fn().mockResolvedValue(null),
      query: jest.fn(() => ({
        fetch: jest.fn().mockResolvedValue([]),
      })),
      prepareCreate: jest.fn(),
      create: jest.fn(),
      fetch: jest.fn().mockResolvedValue([]),
    })),
    write: jest.fn((callback) => {
      const result = callback();
      return Promise.resolve(result);
    }),
    batch: jest.fn().mockResolvedValue(undefined),
  },
}));

jest.mock('@/database/queryByIds', () => ({ fetchByIds: jest.fn() }));
jest.mock('@/database/findLiveIds', () => ({ findLiveIds: jest.fn() }));

jest.mock('../../database/services/WorkoutTemplateService', () => ({
  WorkoutTemplateService: {
    getTemplateWithDetails: jest.fn(),
    convertTemplateExercisesToUI: jest.fn(),
    saveTemplate: jest.fn(),
  },
}));

jest.mock('../../database/repositories/WorkoutPlanRepository', () => ({
  WorkoutPlanRepository: {
    getMembershipsForTemplate: jest.fn(() => ({
      fetch: jest.fn().mockResolvedValue([]),
    })),
  },
}));

jest.mock('../../context/SnackbarContext', () => ({
  useSnackbar: () => ({ showSnackbar: jest.fn() }),
}));

jest.mock('../../utils/handleError', () => ({
  handleError: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('../useConfettiTrigger', () => ({
  useConfettiTrigger: () => ({ showConfetti: jest.fn(), triggerConfetti: jest.fn() }),
}));

jest.mock('../useSettings', () => ({
  useSettings: () => ({ heightUnit: 'cm', isLoading: false, units: 'metric', weightUnit: 'kg' }),
}));

jest.mock('../useTheme', () => ({
  useTheme: () => ({}),
}));

jest.mock('../../utils/workout', () => ({
  ...jest.requireActual('../../utils/workout'),
  transformExercisesToOptions: jest.fn(),
  transformScheduleDays: jest.fn(),
  createExerciseOption: jest.fn(),
  extractExerciseMetadata: jest.fn(),
  updateMetadataWithGroupIds: jest.fn(),
  exercisesToWorkoutFormat: jest.fn(),
  validateWorkoutTitle: jest.fn(),
  formatTemplateRowMeta: jest.fn(),
  isBodyweightExercise: jest.fn(),
}));

const mockWorkoutTemplateService = WorkoutTemplateService as jest.Mocked<
  typeof WorkoutTemplateService
>;
const mockWorkoutPlanRepository = WorkoutPlanRepository as jest.Mocked<
  typeof WorkoutPlanRepository
>;
const mockDatabase = database as jest.Mocked<typeof database>;
const mockWorkoutUtils = workoutUtils as jest.Mocked<typeof workoutUtils>;

describe('hooks/useWorkoutForm per-set template editing', () => {
  const mockExercise: Partial<Exercise> = {
    id: 'ex-1',
    name: 'Bench Press',
    equipmentType: 'barbell',
  };

  const mockExerciseOption = {
    id: 'ex-1',
    label: 'Bench Press',
    description: '3 sets × 10 reps',
    icon: jest.fn(),
    iconBgColor: '#ffffff',
    iconColor: '#131314',
    groupId: undefined,
  };

  beforeEach(() => {
    jest.clearAllMocks();
    mockRouterBack.mockClear();
    mockWorkoutUtils.validateWorkoutTitle.mockReturnValue({ valid: true });
    mockWorkoutUtils.transformExercisesToOptions.mockReturnValue([mockExerciseOption]);
    mockWorkoutUtils.createExerciseOption.mockReturnValue(mockExerciseOption);
    mockWorkoutUtils.extractExerciseMetadata.mockReturnValue({
      sets: [
        { reps: 10, weight: 0, restTimeAfter: 60, setType: 'normal' },
        { reps: 10, weight: 0, restTimeAfter: 60, setType: 'normal' },
        { reps: 10, weight: 0, restTimeAfter: 60, setType: 'normal' },
      ],
      isBodyweight: false,
      groupId: undefined,
    });
    mockWorkoutUtils.updateMetadataWithGroupIds.mockImplementation((prev, reordered) => prev);
    mockWorkoutUtils.exercisesToWorkoutFormat.mockReturnValue([]);
    mockWorkoutTemplateService.getTemplateWithDetails.mockResolvedValue({
      template: {} as any,
      templateExercises: [],
      sets: [],
      schedule: [],
    });
    mockWorkoutTemplateService.convertTemplateExercisesToUI.mockResolvedValue([]);
    mockWorkoutTemplateService.saveTemplate.mockResolvedValue({} as any);
    mockWorkoutPlanRepository.getMembershipsForTemplate.mockReturnValue({
      fetch: jest.fn().mockResolvedValue([]),
    } as any);
  });

  describe('per-set template editing', () => {
    const setOf = (overrides: Partial<TemplateSetDetail> = {}): TemplateSetDetail => ({
      reps: 10,
      weight: 60,
      restTimeAfter: 90,
      setType: 'normal',
      ...overrides,
    });

    const addExercise = async (
      result: { current: ReturnType<typeof useWorkoutForm> },
      exerciseId: string,
      sets: number
    ) => {
      await act(async () => {
        await result.current.handleAddExerciseWithMetadata({
          exerciseId,
          sets,
          reps: 10,
          weight: 60,
          isBodyweight: false,
        });
      });
    };

    beforeEach(() => {
      mockDatabase.get.mockReturnValue({
        find: jest.fn((id: string) =>
          Promise.resolve(
            id === 'ex-2'
              ? { id: 'ex-2', name: 'Squat', equipmentType: 'barbell' }
              : id === 'ex-3'
                ? { id: 'ex-3', name: 'Dip', equipmentType: 'bodyweight' }
                : mockExercise
          )
        ),
      } as any);
      mockWorkoutUtils.createExerciseOption.mockImplementation(
        (_theme, { key, exercise }) =>
          ({
            id: key,
            label: exercise.name ?? '',
            description: '',
            icon: jest.fn(),
            iconBgColor: '',
            iconColor: '',
          }) as any
      );
      mockWorkoutUtils.formatTemplateRowMeta.mockReturnValue({ description: 'row meta' });
      mockWorkoutUtils.isBodyweightExercise.mockReturnValue(false);
    });

    it('keeps two rows of the same exercise apart, each with its own sets', async () => {
      const { result } = renderHook(() => useWorkoutForm());

      await addExercise(result, 'ex-1', 3);
      await addExercise(result, 'ex-1', 1);

      const keys = [...result.current.exerciseMetadata.keys()];
      expect(keys).toHaveLength(2);
      expect(keys[0]).not.toBe(keys[1]);
      expect(result.current.exercises.map((option) => option.id)).toEqual(keys);
      expect(result.current.exerciseMetadata.get(keys[0])?.sets).toHaveLength(3);
      expect(result.current.exerciseMetadata.get(keys[1])?.sets).toHaveLength(1);
    });

    it('deletes only the chosen row of an exercise a saved workout holds twice', async () => {
      const actual = jest.requireActual<typeof workoutUtils>('../../utils/workout');
      mockWorkoutUtils.transformScheduleDays.mockReturnValue([]);
      mockWorkoutUtils.transformExercisesToOptions.mockImplementation(
        actual.transformExercisesToOptions
      );
      mockWorkoutUtils.extractExerciseMetadata.mockImplementation(actual.extractExerciseMetadata);
      const savedRow = (templateExerciseId: string) => ({
        id: 'ex-1',
        templateExerciseId,
        label: 'Bench Press',
        sets: [setOf()],
        isBodyweight: false,
      });
      mockWorkoutTemplateService.convertTemplateExercisesToUI.mockResolvedValue([
        savedRow('te-1'),
        savedRow('te-2'),
      ] as any);

      const { result } = renderHook(() => useWorkoutForm({ templateId: 'tpl-1' }));
      await waitFor(() => expect(result.current.exercises).toHaveLength(2));
      const [first, second] = result.current.exercises.map((option) => option.id);
      act(() => {
        result.current.handleDeleteExercises([first]);
      });

      expect(result.current.exercises.map((option) => option.id)).toEqual([second]);
      expect(result.current.exerciseMetadata.get(second)?.templateExerciseId).toBe('te-2');
      expect(result.current.draftValue.exercises).toHaveLength(1);
    });

    it('writes every set into the draft with its own reps, load, rest and type', async () => {
      const { result } = renderHook(() => useWorkoutForm());
      await addExercise(result, 'ex-1', 1);
      const key = [...result.current.exerciseMetadata.keys()][0];

      const sets = [
        setOf({ reps: 12, weight: 40, restTimeAfter: 60, setType: 'warmup' }),
        setOf({ reps: 8, weight: 60, restTimeAfter: 120, setType: 'normal' }),
        setOf({ reps: 5, weight: 70, restTimeAfter: 180, setType: 'normal' }),
      ];
      act(() => {
        result.current.updateExerciseSets(key, sets);
      });

      expect(result.current.draftValue.exercises).toEqual([
        expect.objectContaining({ exerciseId: 'ex-1', sets }),
      ]);
      expect(result.current.draftValue.exercises[0]).not.toHaveProperty('templateExerciseId');
    });

    it('adds and removes sets without touching the other rows', async () => {
      const { result } = renderHook(() => useWorkoutForm());
      await addExercise(result, 'ex-1', 3);
      await addExercise(result, 'ex-1', 2);
      const [first, second] = [...result.current.exerciseMetadata.keys()];

      act(() => {
        result.current.updateExerciseSets(first, [setOf({ reps: 10 }), setOf({ reps: 9 })]);
      });
      act(() => {
        result.current.updateExerciseSets(second, [
          setOf({ reps: 5 }),
          setOf({ reps: 5 }),
          setOf({ reps: 5 }),
          setOf({ reps: 5 }),
        ]);
      });

      expect(result.current.exerciseMetadata.get(first)?.sets.map((set) => set.reps)).toEqual([
        10, 9,
      ]);
      expect(result.current.exerciseMetadata.get(second)?.sets).toHaveLength(4);
      expect(result.current.draftValue.exercises.map((row) => row.sets.length)).toEqual([2, 4]);
    });

    it('refreshes the row summary from the edited sets', async () => {
      const { result } = renderHook(() => useWorkoutForm());
      await addExercise(result, 'ex-1', 3);
      const key = [...result.current.exerciseMetadata.keys()][0];
      const sets = [setOf({ reps: 8 })];

      act(() => {
        result.current.updateExerciseSets(key, sets);
      });

      expect(mockWorkoutUtils.formatTemplateRowMeta).toHaveBeenLastCalledWith(
        expect.objectContaining({ sets }),
        'metric'
      );
      expect(result.current.exercises.find((option) => option.id === key)?.description).toBe(
        'row meta'
      );
    });

    it('updateExercise patches a row and flags its notes', async () => {
      const { result } = renderHook(() => useWorkoutForm());
      await addExercise(result, 'ex-1', 2);
      const key = [...result.current.exerciseMetadata.keys()][0];

      act(() => {
        result.current.updateExercise(key, { notes: 'Pause at the bottom' });
      });

      expect(result.current.exerciseMetadata.get(key)?.notes).toBe('Pause at the bottom');
      expect(result.current.exercises.find((option) => option.id === key)?.hasNotes).toBe(true);
    });

    it('updateExercise ignores a key that is not in the form', async () => {
      const { result } = renderHook(() => useWorkoutForm());

      act(() => {
        result.current.updateExercise('missing-row', { notes: 'x' });
      });

      expect(result.current.exerciseMetadata.size).toBe(0);
      expect(result.current.exercises).toEqual([]);
    });

    it('swapExercise changes the movement, zeroes each set load and keeps reps, rest and group', async () => {
      const { result } = renderHook(() => useWorkoutForm());
      await addExercise(result, 'ex-1', 2);
      const key = [...result.current.exerciseMetadata.keys()][0];
      const before = [
        setOf({ reps: 8, weight: 80, restTimeAfter: 120 }),
        setOf({ reps: 6, weight: 85, restTimeAfter: 150 }),
      ];
      act(() => {
        result.current.updateExercise(key, {
          sets: before,
          groupId: 'group-A',
          progression: { type: 'linear' } as any,
        });
      });

      await act(async () => {
        await result.current.swapExercise(key, 'ex-2');
      });

      const swapped = result.current.exerciseMetadata.get(key);
      expect(swapped).toMatchObject({
        exerciseId: 'ex-2',
        groupId: 'group-A',
        progression: null,
        isBodyweight: false,
      });
      expect(swapped?.sets).toEqual([
        setOf({ reps: 8, weight: 0, restTimeAfter: 120 }),
        setOf({ reps: 6, weight: 0, restTimeAfter: 150 }),
      ]);
      expect(result.current.exercises.find((option) => option.id === key)?.label).toBe('Squat');

      await act(async () => {
        await result.current.swapExercise(key, 'ex-3');
      });

      expect(result.current.exerciseMetadata.get(key)?.isBodyweight).toBe(true);
    });

    it('swapping a row to the exercise it already has changes nothing', async () => {
      const { result } = renderHook(() => useWorkoutForm());
      await addExercise(result, 'ex-1', 2);
      const key = [...result.current.exerciseMetadata.keys()][0];
      const before = result.current.exerciseMetadata.get(key);

      await act(async () => {
        await result.current.swapExercise(key, 'ex-1');
      });

      expect(result.current.exerciseMetadata.get(key)).toBe(before);
    });

    it('swapping one row leaves another row of the same exercise alone', async () => {
      const { result } = renderHook(() => useWorkoutForm());
      await addExercise(result, 'ex-1', 3);
      await addExercise(result, 'ex-1', 1);
      const [first, second] = [...result.current.exerciseMetadata.keys()];
      const untouched = result.current.exerciseMetadata.get(second);

      await act(async () => {
        await result.current.swapExercise(first, 'ex-2');
      });

      expect(result.current.exerciseMetadata.get(first)?.exerciseId).toBe('ex-2');
      expect(result.current.exerciseMetadata.get(second)).toBe(untouched);
    });
  });
});
