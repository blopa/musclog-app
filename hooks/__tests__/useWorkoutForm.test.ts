/**
 * @jest-environment jsdom
 */

import { act, renderHook, waitFor } from '@testing-library/react';
import { Alert } from 'react-native';

import { database } from '@/database';
import { findLiveIds } from '@/database/findLiveIds';
import Exercise from '@/database/models/Exercise';
import { fetchByIds } from '@/database/queryByIds';
import { WorkoutPlanRepository } from '@/database/repositories/WorkoutPlanRepository';
import { WorkoutTemplateService } from '@/database/services/WorkoutTemplateService';
import { type AddExerciseData, useWorkoutForm } from '@/hooks/useWorkoutForm';
import { handleError } from '@/utils/handleError';
import * as workoutUtils from '@/utils/workout';
import { ExerciseMetadata, type TemplateSetDetail } from '@/utils/workout';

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

const mockShowSnackbar = jest.fn();
jest.mock('../../context/SnackbarContext', () => ({
  useSnackbar: () => ({ showSnackbar: mockShowSnackbar }),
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
const mockAlert = Alert as jest.Mocked<typeof Alert>;
const mockHandleError = handleError as jest.MockedFunction<typeof handleError>;

const mockOnSaveSuccess = jest.fn();

describe('hooks/useWorkoutForm', () => {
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

  const mockTemplate = {
    id: 'template-1',
    name: 'Test Workout',
    description: 'Test Description',
  } as any;

  beforeEach(() => {
    jest.clearAllMocks();
    mockRouterBack.mockClear();
    mockWorkoutUtils.validateWorkoutTitle.mockReturnValue({ valid: true });
    mockWorkoutUtils.transformExercisesToOptions.mockReturnValue([mockExerciseOption]);
    mockWorkoutUtils.createExerciseOption.mockReturnValue(mockExerciseOption);
    mockWorkoutUtils.extractExerciseMetadata.mockReturnValue({
      sets: 3,
      reps: 10,
      weight: 0,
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
    mockWorkoutTemplateService.saveTemplate.mockResolvedValue(mockTemplate);
    mockWorkoutPlanRepository.getMembershipsForTemplate.mockReturnValue({
      fetch: jest.fn().mockResolvedValue([]),
    } as any);
  });

  describe('initial state', () => {
    it('should initialize with default values in create mode', () => {
      const { result } = renderHook(() => useWorkoutForm());

      expect(result.current.workoutTitle).toBe('');
      expect(result.current.description).toBe('');
      expect(result.current.workoutInsights).toBe('none');
      expect(result.current.selectedDays).toEqual([]);
      expect(result.current.focusedField).toBeNull();
      expect(result.current.isLoading).toBe(false);
      expect(result.current.isSaving).toBe(false);
      expect(result.current.selectedExercises).toEqual([]);
      expect(result.current.exercises).toEqual([]);
      expect(result.current.exerciseMetadata.size).toBe(0);
      expect(result.current.isEditMode).toBe(false);
    });

    it('should initialize with loading true in edit mode', () => {
      const { result } = renderHook(() => useWorkoutForm({ templateId: 'template-1' }));

      expect(result.current.isEditMode).toBe(true);
      expect(result.current.isLoading).toBe(true);
    });
  });

  describe('loadTemplate', () => {
    it('should load template data in edit mode', async () => {
      const mockTemplate = {
        name: 'My Workout',
        description: 'Workout description',
      };

      const mockSets = [] as ExerciseMetadata[];
      const mockSchedule = [{ dayOfWeek: 'Monday' }, { dayOfWeek: 'Wednesday' }];
      const mockExercisesInWorkout = [
        {
          id: 'ex-1',
          label: 'Bench Press',
          description: '3 sets × 10 reps',
          sets: 3,
          reps: 10,
          weight: 0,
          isBodyweight: false,
          groupId: undefined,
        },
      ];

      const mockTemplateExercises = [] as any;
      mockWorkoutTemplateService.getTemplateWithDetails.mockResolvedValue({
        template: mockTemplate as any,
        templateExercises: mockTemplateExercises,
        sets: mockSets as any,
        schedule: mockSchedule as any,
      });
      mockWorkoutTemplateService.convertTemplateExercisesToUI.mockResolvedValue(
        mockExercisesInWorkout as any
      );
      mockWorkoutUtils.transformScheduleDays.mockReturnValue([0, 2]);

      const { result } = renderHook(() => useWorkoutForm({ templateId: 'template-1' }));

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.workoutTitle).toBe('My Workout');
      expect(result.current.description).toBe('Workout description');
      expect(result.current.selectedDays).toEqual([0, 2]);
      expect(result.current.selectedPlanIds).toEqual([]);
      expect(mockWorkoutTemplateService.getTemplateWithDetails).toHaveBeenCalledWith('template-1');
      expect(mockWorkoutTemplateService.convertTemplateExercisesToUI).toHaveBeenCalledWith(
        mockTemplateExercises,
        mockSets
      );
    });

    it('should load active plan memberships separately from a standalone schedule', async () => {
      mockWorkoutTemplateService.getTemplateWithDetails.mockResolvedValue({
        template: { name: 'Push', weekDaysJson: [6] } as any,
        templateExercises: [],
        sets: [],
        schedule: [{ dayOfWeek: 'Tuesday' }] as any,
      });
      mockWorkoutPlanRepository.getMembershipsForTemplate.mockReturnValue({
        fetch: jest.fn().mockResolvedValue([{ planId: 'plan-1' }, { planId: 'plan-2' }]),
      } as any);
      mockWorkoutUtils.transformScheduleDays.mockReturnValue([1]);

      const { result } = renderHook(() => useWorkoutForm({ templateId: 'template-1' }));

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.selectedDays).toEqual([1]);
      expect(result.current.selectedPlanIds).toEqual(['plan-1', 'plan-2']);
    });

    it('should handle loading error', async () => {
      const error = new Error('Failed to load');
      mockWorkoutTemplateService.getTemplateWithDetails.mockRejectedValue(error);

      const { result } = renderHook(() => useWorkoutForm({ templateId: 'template-1' }));

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(mockHandleError).toHaveBeenCalledWith(
        error,
        'useWorkoutForm.loadTemplate',
        expect.objectContaining({ snackbarMessage: 'createWorkout.loadError' })
      );
    });

    it('should not load template in create mode', () => {
      renderHook(() => useWorkoutForm());

      expect(mockWorkoutTemplateService.getTemplateWithDetails).not.toHaveBeenCalled();
    });

    it('should not load when templateId is empty string', () => {
      renderHook(() => useWorkoutForm({ templateId: '' }));

      expect(mockWorkoutTemplateService.getTemplateWithDetails).not.toHaveBeenCalled();
    });

    it('should not load when templateId is null', () => {
      renderHook(() => useWorkoutForm({ templateId: null as unknown as string | undefined }));

      expect(mockWorkoutTemplateService.getTemplateWithDetails).not.toHaveBeenCalled();
    });

    it('should set description to empty string when template.description is null', async () => {
      const mockTemplate = {
        name: 'My Workout',
        description: null,
      };
      const mockTemplateExercises = [] as any;
      const mockSets = [] as ExerciseMetadata[];
      const mockSchedule = [{ dayOfWeek: 'Monday' }];

      mockWorkoutTemplateService.getTemplateWithDetails.mockResolvedValue({
        template: mockTemplate as any,
        templateExercises: mockTemplateExercises,
        sets: mockSets as any,
        schedule: mockSchedule as any,
      });
      mockWorkoutTemplateService.convertTemplateExercisesToUI.mockResolvedValue([]);
      mockWorkoutUtils.transformScheduleDays.mockReturnValue([0]);

      const { result } = renderHook(() => useWorkoutForm({ templateId: 'template-1' }));

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.description).toBe('');
    });

    it('should set description to empty string when template.description is undefined', async () => {
      const mockTemplate = {
        name: 'My Workout',
        description: undefined,
      };
      const mockTemplateExercises = [] as any;
      const mockSets = [] as ExerciseMetadata[];
      const mockSchedule = [{ dayOfWeek: 'Monday' }];

      mockWorkoutTemplateService.getTemplateWithDetails.mockResolvedValue({
        template: mockTemplate as any,
        templateExercises: mockTemplateExercises,
        sets: mockSets as any,
        schedule: mockSchedule as any,
      });
      mockWorkoutTemplateService.convertTemplateExercisesToUI.mockResolvedValue([]);
      mockWorkoutUtils.transformScheduleDays.mockReturnValue([0]);

      const { result } = renderHook(() => useWorkoutForm({ templateId: 'template-1' }));

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.description).toBe('');
    });
  });

  describe('toggleDay', () => {
    it('should add day when not selected', () => {
      const { result } = renderHook(() => useWorkoutForm());

      act(() => {
        result.current.toggleDay(0);
      });

      expect(result.current.selectedDays).toEqual([0]);
    });

    it('should remove day when already selected', () => {
      const { result } = renderHook(() => useWorkoutForm());

      act(() => {
        result.current.toggleDay(0);
        result.current.toggleDay(1);
        result.current.toggleDay(0);
      });

      expect(result.current.selectedDays).toEqual([1]);
    });

    it('should keep days sorted', () => {
      const { result } = renderHook(() => useWorkoutForm());

      act(() => {
        result.current.toggleDay(3);
        result.current.toggleDay(1);
        result.current.toggleDay(5);
      });

      expect(result.current.selectedDays).toEqual([1, 3, 5]);
    });
  });

  describe('handleAddExerciseWithMetadata', () => {
    it('should add exercise with metadata', async () => {
      const mockFind = jest.fn().mockResolvedValue(mockExercise);
      mockDatabase.get.mockReturnValue({
        find: mockFind,
      } as any);

      const { result } = renderHook(() => useWorkoutForm());

      const exerciseData: AddExerciseData = {
        exerciseId: 'ex-1',
        sets: 3,
        reps: 10,
        weight: 60,
        isBodyweight: false,
      };

      await act(async () => {
        await result.current.handleAddExerciseWithMetadata(exerciseData);
      });

      expect(mockDatabase.get).toHaveBeenCalledWith('exercises');
      expect(mockFind).toHaveBeenCalledWith('ex-1');
      const [[, call]] = mockWorkoutUtils.createExerciseOption.mock.calls;
      expect(call).toEqual({
        key: expect.any(String),
        exercise: mockExercise,
        metadata: expect.objectContaining({ exerciseId: 'ex-1', isBodyweight: false }),
        units: 'metric',
      });
      expect(result.current.exercises).toHaveLength(1);
      const [key] = [...result.current.exerciseMetadata.keys()];
      expect(key).toBe(call.key);
      expect(result.current.exerciseMetadata.get(key)).toEqual({
        exerciseId: 'ex-1',
        sets: Array.from({ length: 3 }, () => ({
          reps: 10,
          weight: 60,
          restTimeAfter: 60,
          setType: 'normal',
        })),
        isBodyweight: false,
        notes: undefined,
        progression: undefined,
      });
    });

    it('should handle error when adding exercise', async () => {
      const error = new Error('Exercise not found');
      mockDatabase.get.mockReturnValue({
        find: jest.fn().mockRejectedValue(error),
      } as any);

      const { result } = renderHook(() => useWorkoutForm());

      const exerciseData: AddExerciseData = {
        exerciseId: 'ex-1',
        sets: 3,
        reps: 10,
        weight: 0,
        isBodyweight: true,
      };

      await act(async () => {
        await result.current.handleAddExerciseWithMetadata(exerciseData);
      });

      expect(mockHandleError).toHaveBeenCalledWith(
        error,
        'useWorkoutForm.addExercise',
        expect.objectContaining({ snackbarMessage: 'createWorkout.addExerciseError' })
      );
    });
  });

  describe('handleSave', () => {
    it('should save workout template in create mode', async () => {
      mockWorkoutTemplateService.saveTemplate.mockResolvedValue(mockTemplate);

      const { result } = renderHook(() => useWorkoutForm({ onSaveSuccess: mockOnSaveSuccess }));

      act(() => {
        result.current.setWorkoutTitle('New Workout');
        result.current.setDescription('Description');
      });

      await act(async () => {
        await result.current.handleSave();
      });

      expect(mockWorkoutUtils.validateWorkoutTitle).toHaveBeenCalledWith('New Workout');
      expect(mockWorkoutTemplateService.saveTemplate).toHaveBeenCalledWith({
        templateId: undefined,
        name: 'New Workout',
        description: 'Description',
        workoutInsightsType: 'none',
        type: 'strength',
        icon: undefined,
        exercises: [],
        selectedDays: [],
        planIds: [],
      });
      expect(mockOnSaveSuccess).toHaveBeenCalled();
      expect(result.current.isSaving).toBe(false);
    });

    it('should show error when title is invalid', async () => {
      mockWorkoutUtils.validateWorkoutTitle.mockReturnValue({
        valid: false,
        error: 'titleRequired',
      });

      const { result } = renderHook(() => useWorkoutForm());

      act(() => {
        result.current.setWorkoutTitle('');
      });

      await act(async () => {
        await result.current.handleSave();
      });

      expect(result.current.titleError).toBe('createWorkout.validation.titleRequiredMessage');
      expect(mockShowSnackbar).not.toHaveBeenCalled();
      expect(mockWorkoutTemplateService.saveTemplate).not.toHaveBeenCalled();
    });

    it('should clear the title error when the title changes', async () => {
      mockWorkoutUtils.validateWorkoutTitle.mockReturnValue({
        valid: false,
        error: 'titleRequired',
      });

      const { result } = renderHook(() => useWorkoutForm());

      await act(async () => {
        await result.current.handleSave();
      });
      expect(result.current.titleError).toBe('createWorkout.validation.titleRequiredMessage');

      act(() => {
        result.current.setWorkoutTitle('Leg day');
      });

      expect(result.current.titleError).toBeNull();
      expect(result.current.workoutTitle).toBe('Leg day');
    });

    it('should save workout template in edit mode', async () => {
      const existingTemplate = {
        ...mockTemplate,
        workoutInsightsType: 'algorithm',
        type: 'calisthenics',
        icon: 'dumbbell',
      };
      const existingExercises = [
        { ...mockExerciseOption, sets: 3, reps: 10, weight: 20, isBodyweight: false },
      ];
      mockWorkoutTemplateService.getTemplateWithDetails.mockResolvedValue({
        template: existingTemplate,
        templateExercises: [],
        sets: [],
        schedule: [],
      });
      mockWorkoutTemplateService.convertTemplateExercisesToUI.mockResolvedValue(existingExercises);
      mockWorkoutUtils.exercisesToWorkoutFormat.mockReturnValue(existingExercises);
      mockWorkoutUtils.transformScheduleDays.mockReturnValue([0, 2]);
      mockWorkoutPlanRepository.getMembershipsForTemplate.mockReturnValue({
        fetch: jest.fn().mockResolvedValue([{ planId: 'plan-1' }]),
      } as any);

      const { result } = renderHook(() =>
        useWorkoutForm({ templateId: existingTemplate.id, onSaveSuccess: mockOnSaveSuccess })
      );

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.workoutTitle).toBe(existingTemplate.name);
      expect(mockWorkoutTemplateService.saveTemplate).not.toHaveBeenCalled();

      act(() => {
        result.current.setWorkoutTitle('Updated Workout');
        result.current.setDescription('Updated description');
      });

      await act(async () => {
        await result.current.handleSave();
      });

      expect(mockWorkoutTemplateService.saveTemplate).toHaveBeenCalledTimes(1);
      expect(mockWorkoutTemplateService.saveTemplate).toHaveBeenCalledWith({
        templateId: existingTemplate.id,
        name: 'Updated Workout',
        description: 'Updated description',
        workoutInsightsType: 'algorithm',
        type: 'calisthenics',
        icon: 'dumbbell',
        exercises: existingExercises,
        selectedDays: [0, 2],
        planIds: ['plan-1'],
      });
      expect(mockOnSaveSuccess).toHaveBeenCalledTimes(1);
      expect(mockHandleError).not.toHaveBeenCalled();
      expect(result.current.isSaving).toBe(false);
    });

    it('should trim title and description', async () => {
      mockWorkoutTemplateService.saveTemplate.mockResolvedValue(mockTemplate);

      const { result } = renderHook(() => useWorkoutForm({ onSaveSuccess: mockOnSaveSuccess }));

      act(() => {
        result.current.setWorkoutTitle('  Trimmed Title  ');
        result.current.setDescription('  Trimmed Description  ');
      });

      await act(async () => {
        await result.current.handleSave();
      });

      expect(mockWorkoutTemplateService.saveTemplate).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Trimmed Title',
          description: 'Trimmed Description',
          workoutInsightsType: 'none',
          planIds: [],
        })
      );
      expect(mockOnSaveSuccess).toHaveBeenCalled();
    });

    it('should convert empty trimmed description to undefined', async () => {
      mockWorkoutTemplateService.saveTemplate.mockResolvedValue(mockTemplate);

      const { result } = renderHook(() => useWorkoutForm());

      act(() => {
        result.current.setWorkoutTitle('Test Workout');
        result.current.setDescription('   ');
      });

      await act(async () => {
        await result.current.handleSave();
      });

      expect(mockWorkoutTemplateService.saveTemplate).toHaveBeenCalledWith({
        templateId: undefined,
        name: 'Test Workout',
        description: undefined,
        workoutInsightsType: 'none',
        type: 'strength',
        icon: undefined,
        exercises: [],
        selectedDays: [],
        planIds: [],
      });
    });

    it('should handle save error', async () => {
      const error = new Error('Save failed');
      mockWorkoutTemplateService.saveTemplate.mockRejectedValue(error);

      const { result } = renderHook(() => useWorkoutForm());

      act(() => {
        result.current.setWorkoutTitle('Test Workout');
      });

      await act(async () => {
        await result.current.handleSave();
      });

      expect(mockHandleError).toHaveBeenCalledWith(
        error,
        'useWorkoutForm.saveTemplate',
        expect.objectContaining({ snackbarMessage: 'createWorkout.saveError' })
      );
      expect(result.current.isSaving).toBe(false);
    });

    it('should set isSaving state correctly', async () => {
      let resolveSave: (value: any) => void;
      const savePromise = new Promise<any>((resolve) => {
        resolveSave = resolve;
      });
      mockWorkoutTemplateService.saveTemplate.mockReturnValue(savePromise);

      const { result } = renderHook(() => useWorkoutForm());

      act(() => {
        result.current.setWorkoutTitle('Test');
      });

      act(() => {
        result.current.handleSave();
      });

      expect(result.current.isSaving).toBe(true);

      await act(async () => {
        resolveSave!(mockTemplate);
        await savePromise;
      });

      expect(result.current.isSaving).toBe(false);
    });
  });

  describe('handleExerciseOrderChange', () => {
    it('should update exercises and metadata when order changes', () => {
      const { result } = renderHook(() => useWorkoutForm());

      act(() => {
        result.current.setExercises([mockExerciseOption]);
      });

      const reorderedExercises = [
        { ...mockExerciseOption, id: 'ex-2' },
        { ...mockExerciseOption, id: 'ex-1' },
      ];

      act(() => {
        result.current.handleExerciseOrderChange(reorderedExercises);
      });

      expect(result.current.exercises).toEqual(reorderedExercises);
      expect(mockWorkoutUtils.updateMetadataWithGroupIds).toHaveBeenCalled();
    });
  });

  describe('setters', () => {
    it('should update workoutTitle', () => {
      const { result } = renderHook(() => useWorkoutForm());

      act(() => {
        result.current.setWorkoutTitle('New Title');
      });

      expect(result.current.workoutTitle).toBe('New Title');
    });

    it('should update description', () => {
      const { result } = renderHook(() => useWorkoutForm());

      act(() => {
        result.current.setDescription('New Description');
      });

      expect(result.current.description).toBe('New Description');
    });

    it('should update workoutInsights', () => {
      const { result } = renderHook(() => useWorkoutForm());

      act(() => {
        result.current.setWorkoutInsights('algorithm');
      });

      expect(result.current.workoutInsights).toBe('algorithm');
    });

    it('should update focusedField', () => {
      const { result } = renderHook(() => useWorkoutForm());

      act(() => {
        result.current.setFocusedField('title');
      });

      expect(result.current.focusedField).toBe('title');

      act(() => {
        result.current.setFocusedField(null);
      });

      expect(result.current.focusedField).toBeNull();
    });

    it('should update selectedExercises', () => {
      const { result } = renderHook(() => useWorkoutForm());

      act(() => {
        result.current.setSelectedExercises(['ex-1', 'ex-2']);
      });

      expect(result.current.selectedExercises).toEqual(['ex-1', 'ex-2']);
    });
  });

  describe('restoreForm', () => {
    const exercise = (exerciseId: string) => ({
      exerciseId,
      sets: [
        { reps: 10, weight: 40, restTimeAfter: 60, setType: 'normal' },
        { reps: 8, weight: 45, restTimeAfter: 90, setType: 'normal' },
        { reps: 6, weight: 50, restTimeAfter: 120, setType: 'normal' },
      ],
      isBodyweight: false,
      notes: 'slow',
    });

    const saved = {
      title: 'Push day',
      description: 'Heavy',
      insights: 'none',
      type: 'strength',
      days: [1, 3],
      planIds: ['plan-live', 'plan-gone'],
      exercises: [exercise('ex-gone'), exercise('ex-1')],
    };

    beforeEach(() => {
      (fetchByIds as jest.Mock).mockResolvedValue([mockExercise]);
      (findLiveIds as jest.Mock).mockResolvedValue(new Set(['plan-live']));
    });

    it('brings the form back without what was deleted since', async () => {
      const { result } = renderHook(() => useWorkoutForm());

      await act(async () => {
        await result.current.restoreForm(saved);
      });

      expect(result.current.workoutTitle).toBe('Push day');
      expect(result.current.selectedDays).toEqual([1, 3]);
      expect(result.current.selectedPlanIds).toEqual(['plan-live']);
      expect(result.current.exercises).toEqual([expect.objectContaining({ label: 'Bench Press' })]);
      expect([...result.current.exerciseMetadata.values()]).toEqual([
        expect.objectContaining({ exerciseId: 'ex-1', sets: saved.exercises[1].sets }),
      ]);
    });

    it('does not apply a restore invalidated while loading', async () => {
      const { result } = renderHook(() => useWorkoutForm());
      let allowed = true;
      await act(async () => {
        const restoring = result.current.restoreForm(saved, () => allowed);
        allowed = false;
        await restoring;
      });
      expect(result.current.workoutTitle).toBe('');
      expect(result.current.exercises).toEqual([]);
    });

    it('empties everything on reset', async () => {
      const { result } = renderHook(() => useWorkoutForm());
      await act(async () => {
        await result.current.restoreForm(saved);
      });

      act(() => {
        result.current.resetForm();
      });

      expect(result.current.workoutTitle).toBe('');
      expect(result.current.exercises).toEqual([]);
      expect(result.current.exerciseMetadata.size).toBe(0);
      expect(result.current.selectedDays).toEqual([]);
    });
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
            id === 'ex-2' ? { id: 'ex-2', name: 'Squat', equipmentType: 'barbell' } : mockExercise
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
      expect(mockWorkoutUtils.isBodyweightExercise).toHaveBeenCalledWith('barbell');
      expect(result.current.exercises.find((option) => option.id === key)?.label).toBe('Squat');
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
