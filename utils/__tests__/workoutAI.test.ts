import { ExerciseService } from '@/database/services/ExerciseService';
import { ExerciseSuggestionService } from '@/database/services/ExerciseSuggestionService';
import { isExerciseSuggestible, type SubstitutionContext } from '@/utils/exerciseSubstitution';
import { SettingsService } from '@/database/services/SettingsService';
import { WorkoutAnalytics } from '@/database/services/WorkoutAnalytics';
import { WorkoutService } from '@/database/services/WorkoutService';
import { WorkoutTemplateService } from '@/database/services/WorkoutTemplateService';
import {
  buildWorkoutCompletedSummaryForLLM,
  prepareWorkoutDataForAI,
  prepareWorkoutPlan,
  saveWorkoutPlan,
} from '@/utils/workoutAI';
import { settingsGetMock } from '@/database/services/__tests__/settingsGetMock';

jest.mock('lucide-react-native', () => ({ Dumbbell: jest.fn() }));

jest.mock('@/database/services/ChatService', () => ({
  ChatService: { saveMessage: jest.fn() },
}));

jest.mock('@/database/services/ExerciseService', () => ({
  ExerciseService: { getAllExercises: jest.fn() },
}));

jest.mock('@/database/services/ExerciseSuggestionService', () => ({
  ExerciseSuggestionService: {
    getSuggestibleExercises: jest.fn(),
  },
}));

jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: { get: jest.fn() },
}));

jest.mock('@/database/services/WorkoutAnalytics', () => ({
  WorkoutAnalytics: { getProgressiveOverloadData: jest.fn() },
}));

jest.mock('@/database/services/WorkoutService', () => ({
  WorkoutService: {
    completeWorkout: jest.fn(),
    getWorkoutWithDetails: jest.fn(),
    startFreeWorkout: jest.fn(),
    updateWorkoutMetadata: jest.fn(),
    updateWorkoutSets: jest.fn(),
  },
}));

jest.mock('@/database/services/WorkoutTemplateService', () => ({
  WorkoutTemplateService: { createPlanWithTemplates: jest.fn() },
}));

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  default: { t: jest.fn(() => 'My Workout Plan') },
}));

const mockExerciseService = ExerciseService as jest.Mocked<typeof ExerciseService>;
const mockSuggestionService = ExerciseSuggestionService as jest.Mocked<
  typeof ExerciseSuggestionService
>;

let suggestionContext: SubstitutionContext = { restrictions: [], gym: null };
const exercise = (
  id: string,
  muscleGroup: string,
  equipmentType: string,
  mechanicType = 'compound'
) => ({ id, name: id, muscleGroup, equipmentType, mechanicType }) as any;
const mockWorkoutAnalytics = WorkoutAnalytics as jest.Mocked<typeof WorkoutAnalytics>;
const mockWorkoutService = WorkoutService as jest.Mocked<typeof WorkoutService>;
const mockWorkoutTemplateService = WorkoutTemplateService as jest.Mocked<
  typeof WorkoutTemplateService
>;

const planAndSave = async (response: Parameters<typeof prepareWorkoutPlan>[0]) =>
  saveWorkoutPlan(await prepareWorkoutPlan(response));

describe('prepareWorkoutPlan and saveWorkoutPlan', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    suggestionContext = { restrictions: [], gym: null };
    mockSuggestionService.getSuggestibleExercises.mockImplementation(async (all) => {
      const context = suggestionContext;
      return {
        exercises: (all ?? []).filter((candidate) => isExerciseSuggestible(candidate, context)),
        disliked: [],
        context,
      };
    });
    mockExerciseService.getAllExercises.mockResolvedValue([
      { id: 'bench', name: 'Bench Press', equipmentType: 'barbell' } as any,
    ]);
    mockWorkoutAnalytics.getProgressiveOverloadData.mockResolvedValue([]);
    mockWorkoutTemplateService.createPlanWithTemplates.mockResolvedValue({
      plan: { id: 'plan-1' },
      templates: [{ id: 'template-1' }],
    } as any);
  });

  it('prepares a plan for review without writing anything', async () => {
    const prepared = await prepareWorkoutPlan({
      planTitle: 'Push days',
      description: 'One day',
      workoutPlan: [
        {
          title: 'Push',
          recurringOnWeekDay: 'Monday',
          exercises: [{ exerciseId: 'bench', sets: 3, reps: 8, oneRepMaxPercentage: 0 }],
        },
      ],
    } as any);

    expect(prepared.planName).toBe('Push days');
    const sets = prepared.templates[0].template.exercises[0].sets;
    expect(sets).toHaveLength(3);
    expect(sets.every((set) => set.reps === 8 && set.setType === 'normal')).toBe(true);
    expect(mockWorkoutTemplateService.createPlanWithTemplates).not.toHaveBeenCalled();
  });

  it('creates one weekly plan, keeps weekdays on memberships, and falls back for legacy AI output', async () => {
    const result = await planAndSave({
      description: 'Three focused days',
      workoutPlan: [
        {
          title: 'Push',
          description: 'Chest and shoulders',
          recurringOnWeekDay: 'Wednesday',
          exercises: [
            {
              exerciseId: 'bench',
              sets: 3,
              reps: 8,
              oneRepMaxPercentage: 0,
            },
          ],
        },
      ],
    } as any);

    expect(mockWorkoutTemplateService.createPlanWithTemplates).toHaveBeenCalledWith(
      {
        name: 'My Workout Plan',
        description: 'Three focused days',
        cycleType: 'weekly',
      },
      [
        expect.objectContaining({
          template: expect.objectContaining({ name: 'Push', selectedDays: [] }),
          weekDays: [2],
          position: 0,
        }),
      ]
    );
    expect(result).toEqual({
      templateIds: ['template-1'],
      description: 'Three focused days',
      planId: 'plan-1',
      planName: 'My Workout Plan',
    });
  });

  describe('exercise restrictions', () => {
    const planWith = (...exerciseIds: string[]) =>
      ({
        description: 'plan',
        workoutPlan: [
          {
            title: 'Push',
            description: 'd',
            recurringOnWeekDay: 'Monday',
            exercises: exerciseIds.map((exerciseId) => ({
              exerciseId,
              sets: 3,
              reps: 8,
              oneRepMaxPercentage: 0,
            })),
          },
        ],
      }) as any;

    const exercisesInCreatedPlan = () =>
      (
        mockWorkoutTemplateService.createPlanWithTemplates.mock.calls[0][1][0].template
          .exercises as { id: string }[]
      ).map((chosen) => chosen.id);

    beforeEach(() => {
      mockExerciseService.getAllExercises.mockResolvedValue([
        exercise('bench', 'chest', 'barbell'),
        exercise('db-bench', 'chest', 'dumbbell'),
        exercise('cable-fly', 'chest', 'cable', 'isolation'),
        exercise('squat', 'legs', 'barbell'),
      ]);
    });

    it('passes an unrestricted plan through unchanged', async () => {
      await planAndSave(planWith('bench', 'squat'));

      expect(exercisesInCreatedPlan()).toEqual(['bench', 'squat']);
    });

    it('swaps an exercise the user cannot do for the closest allowed one in the same region', async () => {
      suggestionContext = {
        restrictions: [{ exerciseId: 'bench', kind: 'injury', expiresAt: null }],
        gym: null,
      };

      await planAndSave(planWith('bench', 'squat'));

      expect(exercisesInCreatedPlan()).toEqual(['db-bench', 'squat']);
    });

    it('loads a substituted movement from its own strength history', async () => {
      suggestionContext = {
        restrictions: [{ exerciseId: 'bench', kind: 'injury', expiresAt: null }],
        gym: null,
      };
      mockWorkoutAnalytics.getProgressiveOverloadData.mockImplementation(
        async (id) => [{ estimated1RM: id === 'bench' ? 150 : 25 }] as any
      );
      const plan = planWith('bench');
      plan.workoutPlan[0].exercises[0].oneRepMaxPercentage = 80;
      await planAndSave(plan);
      expect(mockWorkoutAnalytics.getProgressiveOverloadData).toHaveBeenCalledWith('db-bench');
      const substituted =
        mockWorkoutTemplateService.createPlanWithTemplates.mock.calls[0][1][0].template
          .exercises[0];
      expect(substituted.id).toBe('db-bench');
      expect(substituted.sets.length).toBeGreaterThan(0);
      expect(substituted.sets.map((set) => set.weight)).toEqual(substituted.sets.map(() => 20));
    });

    it('swaps an exercise whose equipment the gym does not have', async () => {
      suggestionContext = {
        restrictions: [],
        gym: { equipment: ['barbell', 'dumbbell'] },
      };

      await planAndSave(planWith('cable-fly'));

      expect(exercisesInCreatedPlan()).toEqual(['bench']);
    });

    it('never substitutes with an exercise the user dislikes, or one already in the workout', async () => {
      suggestionContext = {
        restrictions: [
          { exerciseId: 'bench', kind: 'never' },
          { exerciseId: 'db-bench', kind: 'dislike' },
        ],
        gym: null,
      };

      await planAndSave(planWith('bench', 'cable-fly'));

      expect(exercisesInCreatedPlan()).toEqual(['cable-fly']);
    });

    it('drops an exercise with no allowed substitute rather than keeping it', async () => {
      suggestionContext = {
        restrictions: [
          { exerciseId: 'squat', kind: 'never' },
          { exerciseId: 'bench', kind: 'never' },
        ],
        gym: null,
      };

      await planAndSave(planWith('squat', 'bench'));

      expect(exercisesInCreatedPlan()).toEqual(['db-bench']);
    });

    it('creates no workout when every exercise in it was ruled out', async () => {
      suggestionContext = {
        restrictions: [{ exerciseId: 'squat', kind: 'never' }],
        gym: { equipment: [] },
      };
      mockExerciseService.getAllExercises.mockResolvedValue([exercise('squat', 'legs', 'barbell')]);

      await planAndSave(planWith('squat'));

      expect(mockWorkoutTemplateService.createPlanWithTemplates).not.toHaveBeenCalled();
    });
  });

  it('preloads progressive overload data in parallel once per unique non-bodyweight exercise', async () => {
    mockExerciseService.getAllExercises.mockResolvedValue([
      exercise('bench', 'chest', 'barbell'),
      exercise('squat', 'legs', 'barbell'),
      exercise('pushup', 'chest', 'Body Weight'),
    ]);

    const started: string[] = [];
    const resolvers = new Map<string, (data: any[]) => void>();
    mockWorkoutAnalytics.getProgressiveOverloadData.mockImplementation(
      (id) =>
        new Promise((resolve) => {
          started.push(id);
          resolvers.set(id, resolve);
        })
    );

    const pending = prepareWorkoutPlan({
      planTitle: 'Parallel Overload',
      description: 'desc',
      workoutPlan: [
        {
          title: 'Day 1',
          recurringOnWeekDay: 'Monday',
          exercises: [
            { exerciseId: 'bench', sets: 3, reps: 8, oneRepMaxPercentage: 75 },
            { exerciseId: 'pushup', sets: 3, reps: 12, oneRepMaxPercentage: 80 },
          ],
        },
        {
          title: 'Day 2',
          recurringOnWeekDay: 'Wednesday',
          exercises: [
            { exerciseId: 'bench', sets: 3, reps: 5, oneRepMaxPercentage: 85 },
            { exerciseId: 'squat', sets: 3, reps: 5, oneRepMaxPercentage: 80 },
          ],
        },
      ],
    } as any);

    await new Promise((r) => setTimeout(r, 0));
    expect(started).toEqual(['bench', 'squat']);
    expect(mockWorkoutAnalytics.getProgressiveOverloadData).toHaveBeenCalledTimes(2);

    resolvers.get('bench')!([{ estimated1RM: 100 }]);
    resolvers.get('squat')!([{ estimated1RM: 150 }]);

    const prepared = await pending;
    expect(prepared.templates[0].template.exercises[0].sets[0].weight).toBe(75);
    expect(prepared.templates[0].template.exercises[1].isBodyweight).toBe(true);
    expect(prepared.templates[0].template.exercises[1].sets[0].weight).toBe(0);
    expect(prepared.templates[1].template.exercises[0].sets[0].weight).toBe(85);
    expect(prepared.templates[1].template.exercises[1].sets[0].weight).toBe(120);
  });
});

describe('completed workout AI summaries', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (SettingsService.get as jest.Mock).mockImplementation(settingsGetMock({ units: 'metric' }));
    mockWorkoutService.getWorkoutWithDetails.mockResolvedValue({
      workoutLog: {
        workoutName: 'Push Day',
        startedAt: Date.UTC(2026, 7, 12, 18),
        completedAt: Date.UTC(2026, 7, 12, 19),
      },
      exercises: [
        { id: 'bench', name: 'Bench Press', muscleGroup: 'chest' },
        { id: 'fly', name: 'Cable Fly', muscleGroup: 'chest' },
      ],
      sets: [
        {
          exerciseId: 'bench',
          reps: 8,
          weight: 80,
          completionStatus: 'performed',
          difficultyLevel: 7,
        },
        {
          exerciseId: 'fly',
          reps: 12,
          weight: 30,
          completionStatus: 'skipped',
        },
      ],
    } as any);
  });

  it('omits skipped sets from completion and analysis payloads', async () => {
    const completionSummary = await buildWorkoutCompletedSummaryForLLM('workout-1', {
      volumeStr: '800 kg',
      durationStr: '60 min',
      personalRecords: 0,
    });
    const analysisPayload = await prepareWorkoutDataForAI('workout-1');

    expect(completionSummary).toContain('Bench Press');
    expect(completionSummary).not.toContain('Cable Fly');
    expect(JSON.parse(analysisPayload).exercises).toEqual([
      {
        name: 'Bench Press',
        muscleGroup: 'chest',
        sets: [{ reps: 8, weight: 80, partials: 0, repsInReserve: 0 }],
      },
    ]);
  });

  it('sends set weights in the displayed unit, not the stored kilograms', async () => {
    (SettingsService.get as jest.Mock).mockImplementation(settingsGetMock({ units: 'imperial' }));

    const summary = await buildWorkoutCompletedSummaryForLLM('workout-1', {
      volumeStr: '1763.7 lbs',
      durationStr: '60 min',
      personalRecords: 0,
      weightUnit: 'lbs',
      format: 'json',
    });

    expect(summary).toContain('"weight": 176.4');
    expect(summary).not.toContain('"weight": 80');
  });
});
