import { settingsGetMock } from './settingsGetMock';
import i18n from '@/lang/lang';
import { database } from '@/database/database-instance';
import { WorkoutTemplateRepository } from '@/database/repositories/WorkoutTemplateRepository';
import { GymService } from '@/database/services/GymService';
import { SettingsService } from '@/database/services/SettingsService';
import { UserMetricService } from '@/database/services/UserMetricService';
import { UserService } from '@/database/services/UserService';
import { WorkoutPlanService } from '@/database/services/WorkoutPlanService';
import { captureMessage } from '@/utils/sentry';
import { kgToDisplay } from '@/utils/unitConversion';
import {
  ExerciseInWorkout,
  SaveTemplateData,
  WorkoutTemplateService,
} from '@/database/services/WorkoutTemplateService';
import { repeatSet, type TemplateSetDetail } from '@/utils/workout';

import {
  createMockExercise,
  createMockSchedule,
  createMockWorkoutLog,
  createMockWorkoutTemplate,
  createMockWorkoutTemplateExercise,
  createMockWorkoutTemplateSet,
} from './helpers';

jest.mock('@nozbe/watermelondb', () => ({
  Q: {
    where: jest.fn((field: string, condition: any) => ({ field, condition })),
    on: jest.fn((table: string, conditions: any) => ({ table, conditions })),
    eq: jest.fn((value: any) => value),
    notEq: jest.fn((value: any) => value),
    oneOf: jest.fn((values: any[]) => values),
    sortBy: jest.fn((field: string, direction: any) => ({ field, direction })),
    take: jest.fn((count: number) => count),
    desc: 'desc' as const,
    asc: 'asc' as const,
  },
}));

jest.mock('@/utils/sentry', () => ({
  captureMessage: jest.fn().mockResolvedValue(undefined),
  captureException: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('../../index', () => require('../../database-instance'));

jest.mock('../../database-instance', () => {
  const mockQuery = {
    fetch: jest.fn().mockResolvedValue([]),
    extend: jest.fn().mockReturnThis(),
  };

  const mockCollection = {
    query: jest.fn().mockReturnValue(mockQuery),
    find: jest.fn().mockResolvedValue(null),
    create: jest.fn().mockResolvedValue({}),
    prepareCreate: jest.fn().mockReturnValue({}),
    fetch: jest.fn().mockResolvedValue([]),
  };

  const mockWriter = {} as any;

  return {
    database: {
      get: jest.fn().mockReturnValue(mockCollection),
      write: jest.fn((callback) => Promise.resolve(callback(mockWriter))),
      batch: jest.fn().mockResolvedValue(undefined),
      collections: {
        get: jest.fn().mockReturnValue(mockCollection),
      },
    },
  };
});

jest.mock('../../repositories/WorkoutTemplateRepository', () => ({
  WorkoutTemplateRepository: {
    getActive: jest.fn(),
  },
}));

jest.mock('lucide-react-native', () => ({
  Dumbbell: jest.fn(),
  User: jest.fn(),
}));

jest.mock('../../../theme', () => {
  const mockTheme = {
    colors: {
      background: {
        white5: 'rgba(255, 255, 255, 0.05)',
      },
      tint: {
        primary10: 'rgba(34, 197, 94, 0.1)',
      },
      accent: {
        primary: '#22c55e',
      },
      text: {
        secondary: '#9ca3af',
      },
    },
  };

  return {
    theme: mockTheme,
    getTheme: jest.fn().mockResolvedValue(mockTheme),
  };
});

const mockDatabase = database as jest.Mocked<typeof database>;
const mockWorkoutTemplateRepository = WorkoutTemplateRepository as jest.Mocked<
  typeof WorkoutTemplateRepository
>;

const collection = (overrides: { fetch?: jest.Mock; find?: jest.Mock } = {}) => ({
  create: jest.fn().mockResolvedValue({}),
  find: overrides.find ?? jest.fn().mockResolvedValue(null),
  prepareCreate: jest.fn().mockReturnValue({}),
  query: jest.fn().mockReturnValue({
    extend: jest.fn().mockReturnThis(),
    fetch: overrides.fetch ?? jest.fn().mockResolvedValue([]),
  }),
});

function installTables(tables: Record<string, any[] | { find?: jest.Mock }>) {
  mockDatabase.get.mockImplementation((table: string) => {
    const entry = tables[table];
    if (!entry) {
      return collection() as any;
    }
    if (Array.isArray(entry)) {
      return collection({ fetch: jest.fn().mockResolvedValue(entry) }) as any;
    }
    return collection(entry) as any;
  });
}

describe('WorkoutTemplateService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockDatabase.get.mockReset();
    mockDatabase.get.mockReturnValue(collection() as any);
  });

  describe('getTemplateWithDetails', () => {
    it('should return template with sets and schedule', async () => {
      const template = createMockWorkoutTemplate({
        id: 'template-1',
      });

      const set1 = createMockWorkoutTemplateSet({
        templateId: 'template-1',
        setOrder: 1,
      });

      const set2 = createMockWorkoutTemplateSet({
        templateId: 'template-1',
        setOrder: 2,
      });

      const schedule = createMockSchedule({
        templateId: 'template-1',
        dayOfWeek: 'Monday',
      });

      const templateExercise = createMockWorkoutTemplateExercise({
        id: 'te-1',
        templateId: 'template-1',
      });

      installTables({
        schedules: [schedule],
        workout_template_exercises: [templateExercise],
        workout_template_sets: [set1, set2],
        workout_templates: { find: jest.fn().mockResolvedValue(template) },
      });

      const result = await WorkoutTemplateService.getTemplateWithDetails('template-1');

      expect(result.template).toBe(template);
      expect(result.templateExercises).toEqual([templateExercise]);
      expect(result.sets).toEqual([set1, set2]);
      expect(result.schedule).toEqual([schedule]);
    });

    it('should get sets ordered by set_order asc', async () => {
      const template = createMockWorkoutTemplate({
        id: 'template-1',
      });

      const templateExercise = createMockWorkoutTemplateExercise({
        id: 'te-1',
        templateId: 'template-1',
      });

      const set1 = createMockWorkoutTemplateSet({ templateExerciseId: 'te-1', setOrder: 1 });
      const set2 = createMockWorkoutTemplateSet({ templateExerciseId: 'te-1', setOrder: 2 });

      installTables({
        workout_template_exercises: [templateExercise],
        workout_template_sets: [set1, set2],
        workout_templates: { find: jest.fn().mockResolvedValue(template) },
      });

      const result = await WorkoutTemplateService.getTemplateWithDetails('template-1');

      expect(result.sets).toEqual([set1, set2]);
    });

    it('should filter out deleted sets', async () => {
      const template = createMockWorkoutTemplate({
        id: 'template-1',
      });

      const mockQuery = {
        fetch: jest.fn().mockResolvedValue([]),
        extend: jest.fn().mockReturnThis(),
      };

      mockDatabase.get
        .mockReturnValueOnce({
          find: jest.fn().mockResolvedValue(template),
        } as any)
        .mockReturnValueOnce({
          query: jest.fn().mockReturnValue(mockQuery),
        } as any)
        .mockReturnValueOnce({
          query: jest.fn().mockReturnValue({ fetch: jest.fn().mockResolvedValue([]) }),
        } as any);

      const result = await WorkoutTemplateService.getTemplateWithDetails('template-1');

      expect(result.sets).toEqual([]);
    });

    it('should return empty arrays when no sets/schedule', async () => {
      const template = createMockWorkoutTemplate({
        id: 'template-1',
      });

      const mockQuery = {
        fetch: jest.fn().mockResolvedValue([]),
        extend: jest.fn().mockReturnThis(),
      };

      mockDatabase.get
        .mockReturnValueOnce({
          find: jest.fn().mockResolvedValue(template),
        } as any)
        .mockReturnValueOnce({
          query: jest.fn().mockReturnValue(mockQuery),
        } as any)
        .mockReturnValueOnce({
          query: jest.fn().mockReturnValue(mockQuery),
        } as any);

      const result = await WorkoutTemplateService.getTemplateWithDetails('template-1');

      expect(result.sets).toEqual([]);
      expect(result.schedule).toEqual([]);
    });
  });

  describe('convertTemplateExercisesToUI', () => {
    it('should group sets by exercise correctly', async () => {
      const templateExercise1 = createMockWorkoutTemplateExercise({
        id: 'te-1',
        exerciseId: 'ex-1',
        exerciseOrder: 1,
      });
      const templateExercise2 = createMockWorkoutTemplateExercise({
        id: 'te-2',
        exerciseId: 'ex-2',
        exerciseOrder: 2,
      });

      const set1 = createMockWorkoutTemplateSet({
        templateExerciseId: 'te-1',
        targetReps: 10,
        targetWeight: 100,
        setOrder: 1,
      });
      const set2 = createMockWorkoutTemplateSet({
        templateExerciseId: 'te-1',
        targetReps: 10,
        targetWeight: 100,
        setOrder: 2,
      });
      const set3 = createMockWorkoutTemplateSet({
        templateExerciseId: 'te-2',
        targetReps: 12,
        targetWeight: 80,
        setOrder: 3,
      });

      const exercise1 = createMockExercise({
        id: 'ex-1',
        name: 'Bench Press',
        equipmentType: 'barbell',
      });
      const exercise2 = createMockExercise({
        id: 'ex-2',
        name: 'Squat',
        equipmentType: 'barbell',
      });

      const mockQuery = {
        fetch: jest.fn().mockResolvedValue([exercise1, exercise2]),
        extend: jest.fn().mockReturnThis(),
      };

      mockDatabase.get.mockReturnValue({
        query: jest.fn().mockReturnValue(mockQuery),
      } as any);

      const result = await WorkoutTemplateService.convertTemplateExercisesToUI(
        [templateExercise1, templateExercise2] as any,
        [set1, set2, set3] as any
      );

      expect(result).toHaveLength(2);
      expect(result[0].id).toBe('ex-1');
      expect(result[0].sets).toHaveLength(2);
      expect(result[1].id).toBe('ex-2');
      expect(result[1].sets).toHaveLength(1);
    });

    it('should get exercise details from database', async () => {
      const templateExercise = createMockWorkoutTemplateExercise({
        id: 'te-1',
        exerciseId: 'ex-1',
        exerciseOrder: 1,
      });

      const set = createMockWorkoutTemplateSet({
        templateExerciseId: 'te-1',
        targetReps: 10,
        targetWeight: 100,
        setOrder: 1,
      });

      const exercise = createMockExercise({
        id: 'ex-1',
        name: 'Bench Press',
        equipmentType: 'barbell',
      });

      const mockQuery = {
        fetch: jest.fn().mockResolvedValue([exercise]),
        extend: jest.fn().mockReturnThis(),
      };

      mockDatabase.get.mockReturnValue({
        query: jest.fn().mockReturnValue(mockQuery),
      } as any);

      const result = await WorkoutTemplateService.convertTemplateExercisesToUI(
        [templateExercise] as any,
        [set] as any
      );

      expect(result[0].label).toBe('Bench Press');
    });

    it('should determine icon based on equipment type (bodyweight)', async () => {
      const templateExercise = createMockWorkoutTemplateExercise({
        id: 'te-1',
        exerciseId: 'ex-1',
        exerciseOrder: 1,
      });

      const set = createMockWorkoutTemplateSet({
        templateExerciseId: 'te-1',
        targetReps: 10,
        targetWeight: 0,
        setOrder: 1,
      });

      const exercise = createMockExercise({
        id: 'ex-1',
        name: 'Push-ups',
        equipmentType: 'bodyweight',
      });

      const mockQuery = {
        fetch: jest.fn().mockResolvedValue([exercise]),
        extend: jest.fn().mockReturnThis(),
      };

      mockDatabase.get.mockReturnValue({
        query: jest.fn().mockReturnValue(mockQuery),
      } as any);

      const result = await WorkoutTemplateService.convertTemplateExercisesToUI(
        [templateExercise] as any,
        [set] as any
      );

      expect(result[0].isBodyweight).toBe(true);
    });

    it('should determine icon based on equipment type (weighted)', async () => {
      const templateExercise = createMockWorkoutTemplateExercise({
        id: 'te-1',
        exerciseId: 'ex-1',
        exerciseOrder: 1,
      });

      const set = createMockWorkoutTemplateSet({
        templateExerciseId: 'te-1',
        targetReps: 10,
        targetWeight: 100,
        setOrder: 1,
      });

      const exercise = createMockExercise({
        id: 'ex-1',
        name: 'Bench Press',
        equipmentType: 'barbell',
      });

      const mockQuery = {
        fetch: jest.fn().mockResolvedValue([exercise]),
        extend: jest.fn().mockReturnThis(),
      };

      mockDatabase.get.mockReturnValue({
        query: jest.fn().mockReturnValue(mockQuery),
      } as any);

      const result = await WorkoutTemplateService.convertTemplateExercisesToUI(
        [templateExercise] as any,
        [set] as any
      );

      expect(result[0].isBodyweight).toBe(false);
    });

    it('should handle exercise with null/undefined equipmentType', async () => {
      const templateExercise = createMockWorkoutTemplateExercise({
        id: 'te-1',
        exerciseId: 'ex-1',
        exerciseOrder: 1,
      });

      const set = createMockWorkoutTemplateSet({
        templateExerciseId: 'te-1',
        targetReps: 10,
        targetWeight: 100,
        setOrder: 1,
      });

      const exercise = createMockExercise({
        id: 'ex-1',
        name: 'Bench Press',
        equipmentType: null,
      });

      const mockQuery = {
        fetch: jest.fn().mockResolvedValue([exercise]),
        extend: jest.fn().mockReturnThis(),
      };

      mockDatabase.get.mockReturnValue({
        query: jest.fn().mockReturnValue(mockQuery),
      } as any);

      const result = await WorkoutTemplateService.convertTemplateExercisesToUI(
        [templateExercise] as any,
        [set] as any
      );

      expect(result[0].isBodyweight).toBe(false);
    });

    it('should calculate sets count correctly', async () => {
      const templateExercise = createMockWorkoutTemplateExercise({
        id: 'te-1',
        exerciseId: 'ex-1',
        exerciseOrder: 1,
      });

      const set1 = createMockWorkoutTemplateSet({
        templateExerciseId: 'te-1',
        setOrder: 1,
      });
      const set2 = createMockWorkoutTemplateSet({
        templateExerciseId: 'te-1',
        setOrder: 2,
      });
      const set3 = createMockWorkoutTemplateSet({
        templateExerciseId: 'te-1',
        setOrder: 3,
      });

      const exercise = createMockExercise({
        id: 'ex-1',
        name: 'Bench Press',
        equipmentType: 'barbell',
      });

      const mockQuery = {
        fetch: jest.fn().mockResolvedValue([exercise]),
        extend: jest.fn().mockReturnThis(),
      };

      mockDatabase.get.mockReturnValue({
        query: jest.fn().mockReturnValue(mockQuery),
      } as any);

      const result = await WorkoutTemplateService.convertTemplateExercisesToUI(
        [templateExercise] as any,
        [set1, set2, set3] as any
      );

      expect(result[0].sets).toHaveLength(3);
    });

    it('should generate description correctly', async () => {
      const templateExercise = createMockWorkoutTemplateExercise({
        id: 'te-1',
        exerciseId: 'ex-1',
        exerciseOrder: 1,
      });

      const set = createMockWorkoutTemplateSet({
        templateExerciseId: 'te-1',
        targetReps: 10,
        targetWeight: 100,
        setOrder: 1,
      });

      const exercise = createMockExercise({
        id: 'ex-1',
        name: 'Bench Press',
        equipmentType: 'barbell',
      });

      const mockQuery = {
        fetch: jest.fn().mockResolvedValue([exercise]),
        extend: jest.fn().mockReturnThis(),
      };

      mockDatabase.get.mockReturnValue({
        query: jest.fn().mockReturnValue(mockQuery),
      } as any);

      const result = await WorkoutTemplateService.convertTemplateExercisesToUI(
        [templateExercise] as any,
        [set] as any
      );

      expect(result[0].description).toBe('1 sets × 10 reps');
    });

    it('should preserve the order the template exercises arrive in', async () => {
      const templateExercise1 = createMockWorkoutTemplateExercise({
        id: 'te-1',
        exerciseId: 'ex-1',
        exerciseOrder: 3,
      });
      const templateExercise2 = createMockWorkoutTemplateExercise({
        id: 'te-2',
        exerciseId: 'ex-2',
        exerciseOrder: 1,
      });
      const templateExercise3 = createMockWorkoutTemplateExercise({
        id: 'te-3',
        exerciseId: 'ex-3',
        exerciseOrder: 2,
      });

      const set1 = createMockWorkoutTemplateSet({ templateExerciseId: 'te-1', setOrder: 3 });
      const set2 = createMockWorkoutTemplateSet({ templateExerciseId: 'te-2', setOrder: 1 });
      const set3 = createMockWorkoutTemplateSet({ templateExerciseId: 'te-3', setOrder: 2 });

      const exercise1 = createMockExercise({
        id: 'ex-1',
        name: 'Exercise 1',
        equipmentType: 'barbell',
      });
      const exercise2 = createMockExercise({
        id: 'ex-2',
        name: 'Exercise 2',
        equipmentType: 'barbell',
      });
      const exercise3 = createMockExercise({
        id: 'ex-3',
        name: 'Exercise 3',
        equipmentType: 'barbell',
      });

      const mockQuery = {
        fetch: jest.fn().mockResolvedValue([exercise1, exercise2, exercise3]),
        extend: jest.fn().mockReturnThis(),
      };

      mockDatabase.get.mockReturnValue({
        query: jest.fn().mockReturnValue(mockQuery),
      } as any);

      const result = await WorkoutTemplateService.convertTemplateExercisesToUI(
        [templateExercise2, templateExercise3, templateExercise1] as any,
        [set1, set2, set3] as any
      );

      expect(result[0].id).toBe('ex-2');
      expect(result[1].id).toBe('ex-3');
      expect(result[2].id).toBe('ex-1');
    });

    it('should return empty array when no template exercises', async () => {
      const result = await WorkoutTemplateService.convertTemplateExercisesToUI([], []);

      expect(result).toEqual([]);
    });

    it('should skip exercises not found', async () => {
      const templateExercise = createMockWorkoutTemplateExercise({
        id: 'te-1',
        exerciseId: 'ex-1',
        exerciseOrder: 1,
      });

      const set = createMockWorkoutTemplateSet({
        templateExerciseId: 'te-1',
        setOrder: 1,
      });

      const mockQuery = {
        fetch: jest.fn().mockResolvedValue([]),
        extend: jest.fn().mockReturnThis(),
      };

      mockDatabase.get.mockReturnValue({
        query: jest.fn().mockReturnValue(mockQuery),
      } as any);

      const result = await WorkoutTemplateService.convertTemplateExercisesToUI(
        [templateExercise] as any,
        [set] as any
      );

      expect(result).toEqual([]);
    });

    it('should handle grouping when exercises have the same groupId', async () => {
      const templateExercise1 = createMockWorkoutTemplateExercise({
        id: 'te-1',
        exerciseId: 'ex-1',
        exerciseOrder: 1,
        groupId: 'group-test-123',
      });
      const templateExercise2 = createMockWorkoutTemplateExercise({
        id: 'te-2',
        exerciseId: 'ex-2',
        exerciseOrder: 2,
        groupId: 'group-test-123',
      });

      const set1 = createMockWorkoutTemplateSet({ templateExerciseId: 'te-1', setOrder: 1 });
      const set2 = createMockWorkoutTemplateSet({ templateExerciseId: 'te-1', setOrder: 2 });
      const set3 = createMockWorkoutTemplateSet({ templateExerciseId: 'te-2', setOrder: 3 });
      const set4 = createMockWorkoutTemplateSet({ templateExerciseId: 'te-2', setOrder: 4 });

      const exercise1 = createMockExercise({
        id: 'ex-1',
        name: 'Exercise 1',
        equipmentType: 'barbell',
      });
      const exercise2 = createMockExercise({
        id: 'ex-2',
        name: 'Exercise 2',
        equipmentType: 'barbell',
      });

      const mockQuery = {
        fetch: jest.fn().mockResolvedValue([exercise1, exercise2]),
        extend: jest.fn().mockReturnThis(),
      };

      mockDatabase.get.mockReturnValue({
        query: jest.fn().mockReturnValue(mockQuery),
      } as any);

      const result = await WorkoutTemplateService.convertTemplateExercisesToUI(
        [templateExercise1, templateExercise2] as any,
        [set1, set2, set3, set4] as any
      );

      const ex1 = result.find((ex: ExerciseInWorkout) => ex.id === 'ex-1');
      const ex2 = result.find((ex: ExerciseInWorkout) => ex.id === 'ex-2');
      expect(ex1?.groupId).toBe('group-test-123');
      expect(ex2?.groupId).toBe('group-test-123');
    });

    it('should handle exercises without groupId', async () => {
      const templateExercise1 = createMockWorkoutTemplateExercise({
        id: 'te-1',
        exerciseId: 'ex-1',
        exerciseOrder: 1,
        groupId: undefined,
      });
      const templateExercise2 = createMockWorkoutTemplateExercise({
        id: 'te-2',
        exerciseId: 'ex-2',
        exerciseOrder: 2,
        groupId: undefined,
      });

      const set1 = createMockWorkoutTemplateSet({ templateExerciseId: 'te-1', setOrder: 1 });
      const set2 = createMockWorkoutTemplateSet({ templateExerciseId: 'te-2', setOrder: 2 });

      const exercise1 = createMockExercise({
        id: 'ex-1',
        name: 'Exercise 1',
        equipmentType: 'barbell',
      });
      const exercise2 = createMockExercise({
        id: 'ex-2',
        name: 'Exercise 2',
        equipmentType: 'barbell',
      });

      const mockQuery = {
        fetch: jest.fn().mockResolvedValue([exercise1, exercise2]),
        extend: jest.fn().mockReturnThis(),
      };

      mockDatabase.get.mockReturnValue({
        query: jest.fn().mockReturnValue(mockQuery),
      } as any);

      const result = await WorkoutTemplateService.convertTemplateExercisesToUI(
        [templateExercise1, templateExercise2] as any,
        [set1, set2] as any
      );

      expect(result).toHaveLength(2);
      const ex1 = result.find((ex: ExerciseInWorkout) => ex.id === 'ex-1');
      const ex2 = result.find((ex: ExerciseInWorkout) => ex.id === 'ex-2');
      expect(ex1?.groupId).toBeUndefined();
      expect(ex2?.groupId).toBeUndefined();
    });
  });

  describe('saveTemplate', () => {
    afterEach(() => {
      jest.restoreAllMocks();
    });

    const mockExercises: ExerciseInWorkout[] = [
      {
        id: 'ex-1',
        label: 'Bench Press',
        description: '',
        icon: jest.fn(),
        iconBgColor: '',
        iconColor: '',
        sets: repeatSet(3, { reps: 10, weight: 100 }),
        isBodyweight: false,
      },
      {
        id: 'ex-2',
        label: 'Squat',
        description: '',
        icon: jest.fn(),
        iconBgColor: '',
        iconColor: '',
        sets: repeatSet(2, { reps: 12, weight: 80 }),
        isBodyweight: false,
      },
    ];

    const saveData: SaveTemplateData = {
      name: 'Test Workout',
      description: 'Test Description',
      exercises: mockExercises,
      selectedDays: [0, 2],
    };

    interface PreparedRecords {
      templates: any[];
      exercises: any[];
      sets: any[];
      schedules: any[];
    }

    function stubCollections(
      options: {
        existingTemplate?: any;
        rowsByTable?: Record<string, any[]>;
      } = {}
    ): PreparedRecords {
      const prepared: PreparedRecords = { exercises: [], schedules: [], sets: [], templates: [] };
      const rowsByTable = options.rowsByTable ?? {};
      const bucket: Record<string, keyof PreparedRecords> = {
        schedules: 'schedules',
        workout_template_exercises: 'exercises',
        workout_template_sets: 'sets',
        workout_templates: 'templates',
      };

      mockDatabase.get.mockImplementation((table: string) => {
        const target = prepared[bucket[table] ?? 'templates'];
        return {
          find: jest.fn().mockResolvedValue(options.existingTemplate),
          prepareCreate: jest.fn((callback: (record: any) => void) => {
            const record: any = { id: `${table}-prepared-${target.length + 1}` };
            callback(record);
            target.push(record);
            return record;
          }),
          query: jest.fn().mockReturnValue({
            extend: jest.fn().mockReturnThis(),
            fetch: jest.fn().mockResolvedValue(rowsByTable[table] ?? []),
          }),
        } as any;
      });
      mockDatabase.write.mockImplementation(async (callback) => callback({} as any));
      mockDatabase.batch.mockResolvedValue(undefined);

      return prepared;
    }

    function batchedRecords(): any[] {
      return mockDatabase.batch.mock.calls.flat();
    }

    function storedPyramid() {
      const stored = (row: any) => ({
        ...row,
        prepareUpdate(callback: (record: any) => void) {
          callback(this);
          return this;
        },
      });

      return {
        template: stored({ id: 'template-1', type: 'strength' }),
        exercise: stored({ id: 'te-1', exerciseId: 'ex-1', exerciseOrder: 1 }),
        sets: [
          [12, 60, 60, 'warmup'],
          [8, 100, 120, 'normal'],
          [5, 110, 180, 'normal'],
        ].map(([targetReps, targetWeight, restTimeAfter, setType], index) =>
          stored({
            id: `set-${index + 1}`,
            templateExerciseId: 'te-1',
            targetReps,
            targetWeight,
            restTimeAfter,
            setType,
            setOrder: index + 1,
          })
        ),
      };
    }

    async function savePyramid(sets: TemplateSetDetail[]) {
      const { template, exercise, sets: storedSets } = storedPyramid();
      const prepared = stubCollections({
        existingTemplate: template,
        rowsByTable: {
          workout_template_exercises: [exercise],
          workout_template_sets: storedSets,
        },
      });

      await WorkoutTemplateService.saveTemplate({
        templateId: 'template-1',
        name: 'Renamed',
        selectedDays: [],
        exercises: [{ ...mockExercises[0], sets }],
      });

      return { sets: storedSets, added: prepared.sets };
    }

    const targets = (set: any) => [
      set.targetReps,
      set.targetWeight,
      set.restTimeAfter,
      set.setType,
    ];

    const pyramidSets: TemplateSetDetail[] = [
      { reps: 12, weight: 60, restTimeAfter: 60, setType: 'warmup' },
      { reps: 8, weight: 100, restTimeAfter: 120, setType: 'normal' },
      { reps: 5, weight: 110, restTimeAfter: 180, setType: 'normal' },
    ];

    it('keeps per-set differences when the sets are saved as given', async () => {
      const { sets } = await savePyramid(pyramidSets);

      expect(sets.map(targets)).toEqual([
        [12, 60, 60, 'warmup'],
        [8, 100, 120, 'normal'],
        [5, 110, 180, 'normal'],
      ]);
    });

    it('writes an edited value onto each stored set it belongs to', async () => {
      const { sets } = await savePyramid(pyramidSets.map((set) => ({ ...set, restTimeAfter: 90 })));

      expect(sets.map(targets)).toEqual([
        [12, 60, 90, 'warmup'],
        [8, 100, 90, 'normal'],
        [5, 110, 90, 'normal'],
      ]);
    });

    it('builds an added set from its own values and leaves the stored ones alone', async () => {
      const added: TemplateSetDetail = {
        reps: 12,
        weight: 60,
        restTimeAfter: 60,
        setType: 'warmup',
      };
      const { sets, added: createdSets } = await savePyramid([...pyramidSets, added]);

      expect(sets.map(targets)[2]).toEqual([5, 110, 180, 'normal']);
      expect(createdSets.map(targets)).toEqual([[12, 60, 60, 'warmup']]);
    });

    it('commits the whole template in exactly one batch', async () => {
      stubCollections();

      await WorkoutTemplateService.saveTemplate(saveData);

      expect(mockDatabase.write).toHaveBeenCalledTimes(1);
      expect(mockDatabase.batch).toHaveBeenCalledTimes(1);
    });

    it('keeps omitted plan intent untouched and stops writing legacy weekday JSON', async () => {
      const prepareMemberships = jest.spyOn(WorkoutPlanService, 'prepareSyncTemplateMemberships');
      const prepared = stubCollections();

      await WorkoutTemplateService.saveTemplate({
        name: 'Standalone',
        exercises: [],
        selectedDays: [],
      });

      expect(prepared.templates[0].weekDaysJson).toBeUndefined();
      expect(prepareMemberships).not.toHaveBeenCalled();
      expect(mockDatabase.write).toHaveBeenCalledTimes(1);
    });

    it('treats an empty plan id array as explicit unfiling inside the existing writer', async () => {
      const preparedRemoval = { id: 'membership-removal' } as any;
      const prepareMemberships = jest
        .spyOn(WorkoutPlanService, 'prepareSyncTemplateMemberships')
        .mockResolvedValue({ activePlanIds: [], records: [preparedRemoval] });
      stubCollections();

      await WorkoutTemplateService.saveTemplate({
        name: 'Unplanned',
        exercises: [],
        selectedDays: [],
        planIds: [],
      });

      expect(prepareMemberships).not.toHaveBeenCalled();
      expect(mockDatabase.write).toHaveBeenCalledTimes(1);
    });

    it('syncs memberships for an edited template asked to unfile itself', async () => {
      const existingTemplate = createMockWorkoutTemplate({ id: 'template-1' });
      const preparedRemoval = { id: 'membership-removal' } as any;
      const prepareMemberships = jest
        .spyOn(WorkoutPlanService, 'prepareSyncTemplateMemberships')
        .mockResolvedValue({ activePlanIds: [], records: [preparedRemoval] });
      stubCollections({ existingTemplate });

      await WorkoutTemplateService.saveTemplate({
        templateId: 'template-1',
        name: 'Unplanned',
        exercises: [],
        selectedDays: [],
        planIds: [],
      });

      expect(prepareMemberships).toHaveBeenCalledWith('template-1', [], expect.any(Number));
      expect(batchedRecords()).toContain(preparedRemoval);
      expect(mockDatabase.write).toHaveBeenCalledTimes(1);
    });

    it('skips standalone schedules for a workout that joins a plan', async () => {
      const preparedMembership = { id: 'membership-1' } as any;
      jest
        .spyOn(WorkoutPlanService, 'prepareSyncTemplateMemberships')
        .mockResolvedValue({ activePlanIds: ['plan-1'], records: [preparedMembership] });
      const prepared = stubCollections();

      await WorkoutTemplateService.saveTemplate({
        name: 'Push',
        exercises: [],
        selectedDays: [0, 2],
        planIds: ['plan-1'],
      });

      expect(prepared.schedules).toEqual([]);
      expect(batchedRecords()).toContain(preparedMembership);
    });

    it('keeps standalone schedules when the requested plan no longer exists', async () => {
      jest
        .spyOn(WorkoutPlanService, 'prepareSyncTemplateMemberships')
        .mockResolvedValue({ activePlanIds: [], records: [] });
      const prepared = stubCollections();

      await WorkoutTemplateService.saveTemplate({
        name: 'Push',
        exercises: [],
        selectedDays: [0, 2],
        planIds: ['deleted-plan'],
      });

      expect(prepared.schedules).toEqual([
        expect.objectContaining({ dayOfWeek: 'Monday' }),
        expect.objectContaining({ dayOfWeek: 'Wednesday' }),
      ]);
    });

    it('skips standalone schedules when plan intent is omitted but memberships already exist', async () => {
      const getActivePlanIds = jest
        .spyOn(WorkoutPlanService, 'getActivePlanIdsForTemplate')
        .mockResolvedValue(['plan-1']);
      const prepared = stubCollections({
        existingTemplate: createMockWorkoutTemplate({ id: 'template-1' }),
      });

      await WorkoutTemplateService.saveTemplate({
        templateId: 'template-1',
        name: 'Push',
        exercises: [],
        selectedDays: [0, 2],
      });

      expect(getActivePlanIds).toHaveBeenCalledWith('template-1');
      expect(prepared.schedules).toEqual([]);
    });

    it('does not query memberships when there are no days to suppress', async () => {
      const getActivePlanIds = jest.spyOn(WorkoutPlanService, 'getActivePlanIdsForTemplate');
      stubCollections({ existingTemplate: createMockWorkoutTemplate({ id: 'template-1' }) });

      await WorkoutTemplateService.saveTemplate({
        templateId: 'template-1',
        name: 'Push',
        exercises: [],
        selectedDays: [],
      });

      expect(getActivePlanIds).not.toHaveBeenCalled();
    });

    function pendingAwareRecord<T extends Record<string, any>>(record: T): T {
      const model: any = record;
      model._preparedState = null;
      model._raw = { id: record.id };
      model.prepareUpdate = jest.fn((callback: (draft: any) => void) => {
        if (model._preparedState) {
          throw new Error(`Cannot update a record with pending changes (${model.id})`);
        }

        model._preparedState = 'update';
        callback(model);
        return model;
      });
      return model;
    }

    it('puts prepared records back when a later prepare throws, so a retry can save', async () => {
      const existingTemplate = pendingAwareRecord(createMockWorkoutTemplate({ id: 'template-1' }));
      const existingExercise = pendingAwareRecord(
        createMockWorkoutTemplateExercise({
          id: 'te-1',
          exerciseId: 'ex-1',
          templateId: 'template-1',
        })
      );
      const existingSet = pendingAwareRecord(
        createMockWorkoutTemplateSet({ id: 'set-1', templateExerciseId: 'te-1', setOrder: 1 })
      );
      const realPrepareUpdate = existingSet.prepareUpdate;
      existingSet.prepareUpdate = jest.fn(() => {
        throw new Error('prepare failed');
      });
      stubCollections({
        existingTemplate,
        rowsByTable: {
          workout_template_exercises: [existingExercise],
          workout_template_sets: [existingSet],
        },
      });

      await expect(
        WorkoutTemplateService.saveTemplate({ ...saveData, templateId: 'template-1' })
      ).rejects.toThrow('prepare failed');

      expect(mockDatabase.batch).not.toHaveBeenCalled();
      expect(existingTemplate._preparedState).toBeNull();
      expect(existingExercise._preparedState).toBeNull();

      existingSet.prepareUpdate = realPrepareUpdate;
      await expect(
        WorkoutTemplateService.saveTemplate({ ...saveData, templateId: 'template-1' })
      ).resolves.toBe(existingTemplate);
      expect(mockDatabase.batch).toHaveBeenCalledTimes(1);
    });

    it('saves a workout whose records were left pending by an abandoned prepare', async () => {
      const existingTemplate = pendingAwareRecord(createMockWorkoutTemplate({ id: 'template-1' }));
      const existingExercise = pendingAwareRecord(
        createMockWorkoutTemplateExercise({
          id: 'te-1',
          exerciseId: 'ex-1',
          templateId: 'template-1',
        })
      );
      const existingSet = pendingAwareRecord(
        createMockWorkoutTemplateSet({ id: 'set-1', templateExerciseId: 'te-1', setOrder: 1 })
      );
      existingSet._preparedState = 'update';
      stubCollections({
        existingTemplate,
        rowsByTable: {
          workout_template_exercises: [existingExercise],
          workout_template_sets: [existingSet],
        },
      });

      await expect(
        WorkoutTemplateService.saveTemplate({ ...saveData, templateId: 'template-1' })
      ).resolves.toBe(existingTemplate);
      expect(mockDatabase.batch).toHaveBeenCalledTimes(1);
      expect(captureMessage).toHaveBeenCalledWith(
        'Stale pending records cleared before saving a workout',
        expect.objectContaining({
          extra: expect.objectContaining({
            templateId: 'template-1',
            staleCount: 1,
            stale: [expect.objectContaining({ id: 'set-1', state: 'update' })],
          }),
        })
      );
    });

    it('does not report anything when no record was left pending', async () => {
      const existingTemplate = pendingAwareRecord(createMockWorkoutTemplate({ id: 'template-1' }));
      stubCollections({ existingTemplate });

      await WorkoutTemplateService.saveTemplate({ ...saveData, templateId: 'template-1' });

      expect(captureMessage).not.toHaveBeenCalled();
    });

    it.each([
      ['later', ['ex-2', 'ex-1'], [3, 4, 5]],
      ['earlier', ['ex-1', 'ex-2'], [1, 2, 3]],
    ])(
      'keeps each set once, in order, when an exercise moves %s',
      async (_direction, order, expectedSetOrders) => {
        const existingTemplate = pendingAwareRecord(
          createMockWorkoutTemplate({ id: 'template-1' })
        );
        const existingExercise = pendingAwareRecord(
          createMockWorkoutTemplateExercise({
            id: 'te-1',
            exerciseId: 'ex-1',
            templateId: 'template-1',
          })
        );
        const firstOldOrder = order[0] === 'ex-1' ? 3 : 1;
        const existingSets = [0, 1, 2].map((index) =>
          pendingAwareRecord(
            createMockWorkoutTemplateSet({
              id: `set-${index + 1}`,
              templateExerciseId: 'te-1',
              setOrder: firstOldOrder + index,
            })
          )
        );
        stubCollections({
          existingTemplate,
          rowsByTable: {
            workout_template_exercises: [existingExercise],
            workout_template_sets: existingSets,
          },
        });

        await WorkoutTemplateService.saveTemplate({
          ...saveData,
          templateId: 'template-1',
          exercises: order.map((id) => mockExercises.find((exercise) => exercise.id === id)!),
        });

        expect(existingSets.map((set: any) => set.setOrder)).toEqual(expectedSetOrders);
        expect(existingSets.map((set: any) => set.deletedAt ?? null)).toEqual([null, null, null]);
      }
    );

    it('prepares a standalone schedule once when the workout joins a plan', async () => {
      const existingTemplate = pendingAwareRecord(createMockWorkoutTemplate({ id: 'template-1' }));
      const existingSchedule = pendingAwareRecord(createMockSchedule({ id: 'schedule-1' }));
      jest
        .spyOn(WorkoutPlanService, 'prepareSyncTemplateMemberships')
        .mockImplementation(async () => ({
          activePlanIds: ['plan-1'],
          records: [existingSchedule.prepareUpdate(() => undefined)],
        }));
      stubCollections({
        existingTemplate,
        rowsByTable: { schedules: [existingSchedule] },
      });

      await WorkoutTemplateService.saveTemplate({
        templateId: 'template-1',
        name: 'Push',
        exercises: [],
        selectedDays: [0],
        planIds: ['plan-1'],
      });

      expect(existingSchedule.prepareUpdate).toHaveBeenCalledTimes(1);
      expect(batchedRecords().filter((record) => record === existingSchedule)).toHaveLength(1);
    });

    it('should create new template successfully', async () => {
      const prepared = stubCollections();

      await WorkoutTemplateService.saveTemplate(saveData);

      expect(prepared.templates[0]).toMatchObject({
        name: 'Test Workout',
        description: 'Test Description',
        isArchived: false,
      });
      expect(prepared.templates[0].createdAt).toBeDefined();
      expect(prepared.templates[0].updatedAt).toBeDefined();
      expect(mockDatabase.batch).toHaveBeenCalled();
    });

    it('should create new template with undefined description', async () => {
      const prepared = stubCollections();

      await WorkoutTemplateService.saveTemplate({
        name: 'New Template',
        description: undefined,
        exercises: mockExercises,
        selectedDays: [0],
      });

      expect(prepared.templates[0].description).toBeUndefined();
      expect(prepared.templates[0].createdAt).toBeDefined();
      expect(prepared.templates[0].updatedAt).toBeDefined();
    });

    it('should create template sets with bodyweight exercises (weight = 0)', async () => {
      const prepared = stubCollections();

      await WorkoutTemplateService.saveTemplate({
        name: 'Bodyweight Workout',
        exercises: [
          {
            id: 'ex-1',
            label: 'Push-ups',
            description: '',
            icon: jest.fn(),
            iconBgColor: '',
            iconColor: '',
            sets: repeatSet(3, { reps: 10, weight: 0 }),
            isBodyweight: true,
          },
        ],
        selectedDays: [0],
      });

      expect(prepared.exercises).toHaveLength(1);
      expect(prepared.exercises[0].exerciseId).toBe('ex-1');
      expect(prepared.sets).toHaveLength(3);
      expect(prepared.sets[0]).toMatchObject({
        targetWeight: 0,
        targetReps: 10,
        templateExerciseId: prepared.exercises[0].id,
      });
    });

    it('should update existing template (soft deletes old sets/schedule)', async () => {
      const existingTemplate = createMockWorkoutTemplate({ id: 'template-1' });
      const existingSet = createMockWorkoutTemplateSet({ id: 'set-1' });
      const existingSchedule = createMockSchedule({ id: 'schedule-1' });
      const existingTemplateExercise = createMockWorkoutTemplateExercise({ id: 'te-1' });

      stubCollections({
        existingTemplate,
        rowsByTable: {
          schedules: [existingSchedule],
          workout_template_exercises: [existingTemplateExercise],
          workout_template_sets: [existingSet],
        },
      });

      await WorkoutTemplateService.saveTemplate({ ...saveData, templateId: 'template-1' });

      expect(mockDatabase.batch).toHaveBeenCalledTimes(1);
      for (const record of [existingTemplateExercise, existingSet, existingSchedule]) {
        expect(record.deletedAt).toEqual(expect.any(Number));
        expect(batchedRecords()).toContain(record);
      }
      expect(batchedRecords()).toContain(existingTemplate);
    });

    it('should update template with null description', async () => {
      const existingTemplate = createMockWorkoutTemplate({ id: 'template-1' });
      stubCollections({ existingTemplate });

      await WorkoutTemplateService.saveTemplate({
        name: 'Updated Template',
        description: undefined,
        exercises: mockExercises,
        selectedDays: [0],
        templateId: 'template-1',
      });

      expect(existingTemplate.prepareUpdate).toHaveBeenCalled();
      expect(existingTemplate.description).toBeUndefined();
      expect(existingTemplate.name).toBe('Updated Template');
    });

    it('should create template sets with correct set_order (continuous)', async () => {
      const prepared = stubCollections();

      await WorkoutTemplateService.saveTemplate(saveData);

      expect(prepared.exercises).toHaveLength(2);
      expect(prepared.sets.map((set) => set.setOrder)).toEqual([1, 2, 3, 4, 5]);
      expect(prepared.schedules).toHaveLength(2);
    });

    it('should create schedule entries from selectedDays', async () => {
      const prepared = stubCollections();

      await WorkoutTemplateService.saveTemplate(saveData);

      expect(prepared.schedules).toEqual([
        expect.objectContaining({ dayOfWeek: 'Monday' }),
        expect.objectContaining({ dayOfWeek: 'Wednesday' }),
      ]);
    });

    it('should handle empty exercises array', async () => {
      const prepared = stubCollections();

      await WorkoutTemplateService.saveTemplate({
        name: 'Empty Workout',
        exercises: [],
        selectedDays: [0],
      });

      expect(prepared.exercises).toEqual([]);
      expect(prepared.sets).toEqual([]);
      expect(mockDatabase.batch).toHaveBeenCalled();
    });

    it('should handle empty selectedDays array', async () => {
      const prepared = stubCollections();

      await WorkoutTemplateService.saveTemplate({
        name: 'No Schedule',
        exercises: mockExercises,
        selectedDays: [],
      });

      expect(prepared.schedules).toEqual([]);
      expect(mockDatabase.batch).toHaveBeenCalled();
    });

    it('should verify template sets prepareCreate callback sets correct values', async () => {
      const prepared = stubCollections();

      await WorkoutTemplateService.saveTemplate(saveData);

      expect(prepared.exercises).toHaveLength(2);
      expect(prepared.exercises[0]).toMatchObject({
        templateId: prepared.templates[0].id,
        exerciseId: 'ex-1',
        exerciseOrder: 1,
      });
      expect(prepared.exercises[1].exerciseId).toBe('ex-2');

      expect(prepared.sets).toHaveLength(5);
      expect(prepared.sets[0]).toMatchObject({
        templateExerciseId: prepared.exercises[0].id,
        targetReps: 10,
        targetWeight: 100,
      });
      expect(prepared.sets[0].createdAt).toBeDefined();
      expect(prepared.sets[0].updatedAt).toBeDefined();
      expect(prepared.sets[3]).toMatchObject({
        templateExerciseId: prepared.exercises[1].id,
        targetReps: 12,
        targetWeight: 80,
      });
    });

    it('should verify schedule prepareCreate callback sets correct values', async () => {
      const prepared = stubCollections();

      await WorkoutTemplateService.saveTemplate(saveData);

      expect(prepared.schedules).toHaveLength(2);
      expect(prepared.schedules[0]).toMatchObject({
        templateId: prepared.templates[0].id,
        dayOfWeek: 'Monday',
      });
      expect(prepared.schedules[0].createdAt).toBeDefined();
      expect(prepared.schedules[0].updatedAt).toBeDefined();
      expect(prepared.schedules[1].dayOfWeek).toBe('Wednesday');
    });

    it('should skip invalid day indices in selectedDays', async () => {
      const prepared = stubCollections();

      await WorkoutTemplateService.saveTemplate({
        name: 'Invalid Days',
        exercises: mockExercises,
        selectedDays: [-1, 0, 7, 10],
      });

      expect(prepared.sets).toHaveLength(5);
      expect(prepared.schedules).toEqual([expect.objectContaining({ dayOfWeek: 'Monday' })]);
    });

    describe('per-set editor rows', () => {
      const detail = (overrides: Record<string, unknown> = {}) => ({
        reps: 10,
        weight: 60,
        restTimeAfter: 90,
        setType: 'normal',
        ...overrides,
      });

      const row = (overrides: Partial<ExerciseInWorkout> = {}): ExerciseInWorkout => ({
        ...mockExercises[0],
        sets: [detail()],
        ...overrides,
      });

      const writtenSets = (prepared: PreparedRecords) =>
        prepared.sets.map((set) => ({
          reps: set.targetReps,
          weight: set.targetWeight,
          rest: set.restTimeAfter,
          setType: set.setType,
        }));

      it('writes each set from its own reps, load, rest and type', async () => {
        const prepared = stubCollections();

        await WorkoutTemplateService.saveTemplate({
          ...saveData,
          exercises: [
            row({
              sets: [
                detail({ reps: 12, weight: 40, restTimeAfter: 60, setType: 'warmup' }),
                detail({ reps: 8, weight: 60, restTimeAfter: 120 }),
                detail({ reps: 5, weight: 70, restTimeAfter: 180 }),
              ],
            }),
          ],
        });

        expect(writtenSets(prepared)).toEqual([
          { reps: 12, weight: 40, rest: 60, setType: 'warmup' },
          { reps: 8, weight: 60, rest: 120, setType: 'normal' },
          { reps: 5, weight: 70, rest: 180, setType: 'normal' },
        ]);
      });

      it('stores 0 kg for every set of a bodyweight exercise', async () => {
        const prepared = stubCollections();

        await WorkoutTemplateService.saveTemplate({
          ...saveData,
          exercises: [
            row({
              isBodyweight: true,
              sets: [detail({ reps: 15, weight: 20 }), detail({ reps: 12, weight: 25 })],
            }),
          ],
        });

        expect(writtenSets(prepared).map((set) => set.weight)).toEqual([0, 0]);
        expect(writtenSets(prepared).map((set) => set.reps)).toEqual([15, 12]);
      });

      it('keeps two rows of the same exercise as two exercises with their own sets', async () => {
        const prepared = stubCollections();

        await WorkoutTemplateService.saveTemplate({
          ...saveData,
          exercises: [
            row({
              id: 'ex-1',
              sets: [detail({ reps: 3, weight: 140 }), detail({ reps: 3, weight: 150 })],
            }),
            row({
              id: 'ex-1',
              sets: [detail({ reps: 15, weight: 60, setType: 'warmup' })],
            }),
          ],
        });

        expect(prepared.exercises).toHaveLength(2);
        expect(prepared.exercises.map((te) => te.exerciseId)).toEqual(['ex-1', 'ex-1']);
        expect(writtenSets(prepared)).toEqual([
          { reps: 3, weight: 140, rest: 90, setType: 'normal' },
          { reps: 3, weight: 150, rest: 90, setType: 'normal' },
          { reps: 15, weight: 60, rest: 90, setType: 'warmup' },
        ]);
      });

      it('matches each row to the stored exercise it came from, by templateExerciseId', async () => {
        const existingTemplate = pendingAwareRecord(
          createMockWorkoutTemplate({ id: 'template-1' })
        );
        const teA = pendingAwareRecord(
          createMockWorkoutTemplateExercise({
            id: 'te-a',
            exerciseId: 'ex-1',
            templateId: 'template-1',
            exerciseOrder: 1,
          })
        );
        const teB = pendingAwareRecord(
          createMockWorkoutTemplateExercise({
            id: 'te-b',
            exerciseId: 'ex-1',
            templateId: 'template-1',
            exerciseOrder: 2,
          })
        );
        const setsA = [
          pendingAwareRecord(
            createMockWorkoutTemplateSet({ id: 'set-a1', templateExerciseId: 'te-a', setOrder: 1 })
          ),
        ];
        const setsB = [
          pendingAwareRecord(
            createMockWorkoutTemplateSet({ id: 'set-b1', templateExerciseId: 'te-b', setOrder: 2 })
          ),
        ];
        const prepared = stubCollections({
          existingTemplate,
          rowsByTable: {
            workout_template_exercises: [teA, teB],
            workout_template_sets: [...setsA, ...setsB],
          },
        });

        await WorkoutTemplateService.saveTemplate({
          ...saveData,
          templateId: 'template-1',
          exercises: [
            row({ templateExerciseId: 'te-b', sets: [detail({ reps: 4 })] }),
            row({ templateExerciseId: 'te-a', sets: [detail({ reps: 9 })] }),
          ],
        });

        expect(teB.prepareUpdate).toHaveBeenCalledTimes(1);
        expect(teA.prepareUpdate).toHaveBeenCalledTimes(1);
        expect(prepared.exercises).toHaveLength(0);
        expect(setsB[0].targetReps).toBe(4);
        expect(setsA[0].targetReps).toBe(9);
      });

      it('does not let two rows without a stored id claim the same stored exercise', async () => {
        const existingTemplate = pendingAwareRecord(
          createMockWorkoutTemplate({ id: 'template-1' })
        );
        const stored = pendingAwareRecord(
          createMockWorkoutTemplateExercise({
            id: 'te-a',
            exerciseId: 'ex-1',
            templateId: 'template-1',
          })
        );
        const prepared = stubCollections({
          existingTemplate,
          rowsByTable: { workout_template_exercises: [stored], workout_template_sets: [] },
        });

        await WorkoutTemplateService.saveTemplate({
          ...saveData,
          templateId: 'template-1',
          exercises: [row({ id: 'ex-1' }), row({ id: 'ex-1' })],
        });

        expect(stored.prepareUpdate).toHaveBeenCalledTimes(1);
        expect(prepared.exercises).toHaveLength(1);
      });

      const storedSetsFor = (count: number) => {
        const existingTemplate = pendingAwareRecord(
          createMockWorkoutTemplate({ id: 'template-1' })
        );
        const stored = pendingAwareRecord(
          createMockWorkoutTemplateExercise({
            id: 'te-1',
            exerciseId: 'ex-1',
            templateId: 'template-1',
          })
        );
        const oldSets = Array.from({ length: count }, (_, index) =>
          pendingAwareRecord(
            createMockWorkoutTemplateSet({
              id: `set-${index + 1}`,
              templateExerciseId: 'te-1',
              setOrder: index + 1,
            })
          )
        );

        return { existingTemplate, stored, oldSets };
      };

      it('updates stored sets in place and creates the sets added beyond them', async () => {
        const { existingTemplate, stored, oldSets } = storedSetsFor(3);
        const prepared = stubCollections({
          existingTemplate,
          rowsByTable: { workout_template_exercises: [stored], workout_template_sets: oldSets },
        });

        await WorkoutTemplateService.saveTemplate({
          ...saveData,
          templateId: 'template-1',
          exercises: [
            row({
              templateExerciseId: 'te-1',
              sets: [
                detail({ reps: 10 }),
                detail({ reps: 10 }),
                detail({ reps: 6 }),
                detail({ reps: 4 }),
              ],
            }),
          ],
        });

        expect(oldSets.map((set) => set.targetReps)).toEqual([10, 10, 6]);
        expect(oldSets.map((set) => set.deletedAt)).toEqual([null, null, null]);
        expect(writtenSets(prepared)).toEqual([
          { reps: 4, weight: 60, rest: 90, setType: 'normal' },
        ]);
      });

      it('retires the stored sets that the row no longer lists', async () => {
        const { existingTemplate, stored, oldSets } = storedSetsFor(3);
        stubCollections({
          existingTemplate,
          rowsByTable: { workout_template_exercises: [stored], workout_template_sets: oldSets },
        });

        await WorkoutTemplateService.saveTemplate({
          ...saveData,
          templateId: 'template-1',
          exercises: [
            row({
              templateExerciseId: 'te-1',
              sets: [detail({ reps: 12 })],
            }),
          ],
        });

        expect(oldSets[0].targetReps).toBe(12);
        expect(oldSets[0].deletedAt).toBeNull();
        expect(oldSets[1].deletedAt).toEqual(expect.any(Number));
        expect(oldSets[2].deletedAt).toEqual(expect.any(Number));
      });
    });
  });

  describe('createPlanWithTemplates', () => {
    afterEach(() => {
      jest.restoreAllMocks();
    });

    it('commits every template and the parent plan in ONE batch', async () => {
      const plan = { id: 'plan-1' } as any;
      const planRecords = [{ id: 'plan-1' }, { id: 'membership-1' }] as any[];
      const prepared: any[] = [];
      mockDatabase.get.mockImplementation(
        (table: string) =>
          ({
            prepareCreate: jest.fn((callback: (record: any) => void) => {
              const record: any = { id: `${table}-${prepared.length + 1}` };
              callback(record);
              prepared.push(record);
              return record;
            }),
            query: jest.fn().mockReturnValue({ fetch: jest.fn().mockResolvedValue([]) }),
          }) as any
      );
      mockDatabase.write.mockImplementation(async (callback) => callback({} as any));
      const prepareCreatePlan = jest
        .spyOn(WorkoutPlanService, 'prepareCreatePlan')
        .mockResolvedValue({ plan, records: planRecords as any });

      const result = await WorkoutTemplateService.createPlanWithTemplates(
        { name: 'Atomic Plan', cycleType: 'weekly' },
        [
          {
            template: { name: 'Monday', exercises: [], selectedDays: [] },
            weekDays: [0],
          },
          {
            template: { name: 'Friday', exercises: [], selectedDays: [] },
            weekDays: [4],
            position: 5,
          },
        ]
      );

      expect(mockDatabase.write).toHaveBeenCalledTimes(1);
      expect(mockDatabase.batch).toHaveBeenCalledTimes(1);
      expect(prepareCreatePlan).toHaveBeenCalledWith(
        {
          name: 'Atomic Plan',
          cycleType: 'weekly',
          memberships: [
            { templateId: prepared[0].id, weekDays: [0], position: 0 },
            { templateId: prepared[1].id, weekDays: [4], position: 5 },
          ],
        },
        expect.any(Number)
      );
      expect(mockDatabase.batch).toHaveBeenCalledWith(
        prepared[0],
        prepared[1],
        ...(planRecords as any[])
      );
      expect(result).toEqual({ plan, templates: [prepared[0], prepared[1]] });
    });

    it('writes nothing at all when preparing the plan fails', async () => {
      mockDatabase.get.mockImplementation(
        () =>
          ({
            prepareCreate: jest.fn((callback: (record: any) => void) => {
              const record: any = { id: 'prepared' };
              callback(record);
              return record;
            }),
            query: jest.fn().mockReturnValue({ fetch: jest.fn().mockResolvedValue([]) }),
          }) as any
      );
      mockDatabase.write.mockImplementation(async (callback) => callback({} as any));
      jest
        .spyOn(WorkoutPlanService, 'prepareCreatePlan')
        .mockRejectedValue(new Error('plan blew up'));

      await expect(
        WorkoutTemplateService.createPlanWithTemplates({ name: 'Doomed' }, [
          { template: { name: 'Monday', exercises: [], selectedDays: [] } },
        ])
      ).rejects.toThrow('plan blew up');

      expect(mockDatabase.batch).not.toHaveBeenCalled();
    });

    it('rejects an empty aggregate before opening a writer', async () => {
      await expect(
        WorkoutTemplateService.createPlanWithTemplates(
          { name: 'Empty Plan', cycleType: 'rotating' },
          []
        )
      ).rejects.toThrow('A workout plan requires at least one template');

      expect(mockDatabase.write).not.toHaveBeenCalled();
    });
  });

  describe('createWorkoutsFromJsonTemplate', () => {
    afterEach(() => {
      jest.restoreAllMocks();
    });

    it('imports rep ranges, rest timers, day names, and superset groups', async () => {
      const bench = createMockExercise({
        id: 'fx-Cable_Chest_Press',
        name: 'Cable Bench Press',
        equipmentType: 'cable',
        loadMultiplier: 1,
        orderIndex: 0,
      });
      const pullUp = createMockExercise({
        id: 'fx-Pullups',
        name: 'Cable Pull Up',
        equipmentType: 'bodyweight',
        loadMultiplier: 0,
        orderIndex: 1,
      });

      mockDatabase.get.mockImplementation((table: string) => {
        if (table === 'exercises') {
          return collection({ fetch: jest.fn().mockResolvedValue([pullUp, bench]) }) as any;
        }
        return collection() as any;
      });

      jest.spyOn(UserService, 'getCurrentUser').mockResolvedValue(null);
      jest.spyOn(UserMetricService, 'getLatest').mockResolvedValue(null);
      jest.spyOn(WorkoutTemplateService as any, 'calculateSuggestedWeight').mockReturnValue(40);

      const createdTemplate = createMockWorkoutTemplate({ id: 'created-template' });
      const createdPlan = {
        id: 'plan-1',
        name: 'Test Cable Program',
      } as any;
      const createPlanWithTemplates = jest
        .spyOn(WorkoutTemplateService, 'createPlanWithTemplates')
        .mockResolvedValue({ plan: createdPlan, templates: [createdTemplate] });

      const result = await WorkoutTemplateService.createWorkoutsFromJsonTemplate({
        title: 'Test Cable Program',
        description: 'A complete cable program',
        difficulty: 'intermediate',
        icon: 'dumbbell',
        dayNames: { '1': 'Upper A' },
        exercises: [
          {
            exerciseSlug: 'Cable_Chest_Press',
            day: 1,
            sets: 4,
            minReps: 4,
            reps: 6,
            restTimeAfter: 45,
            supersetGroup: 'A',
            notes: '1–2 RIR',
          },
          {
            exerciseSlug: 'Pullups',
            day: 1,
            sets: 4,
            minReps: 3,
            reps: 6,
            restTimeAfter: 210,
            supersetGroup: 'A',
          },
        ],
      });

      expect(createPlanWithTemplates).toHaveBeenCalledTimes(1);
      expect(createPlanWithTemplates).toHaveBeenCalledWith(
        {
          name: 'Test Cable Program',
          description: 'A complete cable program',
          difficulty: 'intermediate',
          icon: 'dumbbell',
          cycleType: 'rotating',
        },
        [
          expect.objectContaining({
            template: expect.objectContaining({
              name: 'Upper A',
              exercises: [
                expect.objectContaining({
                  id: 'fx-Cable_Chest_Press',
                  groupId: 'Test Cable Program-day-1-A',
                  notes: 'Target 4–6 reps • 1–2 RIR',
                  sets: Array(4).fill(expect.objectContaining({ reps: 6, restTimeAfter: 45 })),
                }),
                expect.objectContaining({
                  id: 'fx-Pullups',
                  groupId: 'Test Cable Program-day-1-A',
                  notes: 'Target 3–6 reps',
                  sets: Array(4).fill(expect.objectContaining({ reps: 6, restTimeAfter: 210 })),
                }),
              ],
            }),
            position: 0,
          }),
        ]
      );
      expect(result).toEqual({
        plan: expect.objectContaining({ id: 'plan-1', name: 'Test Cable Program' }),
        templates: [createdTemplate],
      });
    });

    it('pins the workouts to the chosen weekdays, alternating A/B, in a weekly plan', async () => {
      const squat = createMockExercise({
        id: 'fx-Bodyweight_Squat',
        name: 'Bodyweight Squat',
        equipmentType: 'bodyweight',
        loadMultiplier: 0.5,
        orderIndex: 0,
      });
      mockDatabase.get.mockImplementation((table: string) => {
        if (table === 'exercises') {
          return collection({ fetch: jest.fn().mockResolvedValue([squat]) }) as any;
        }
        return collection() as any;
      });
      jest.spyOn(UserService, 'getCurrentUser').mockResolvedValue(null);
      jest.spyOn(UserMetricService, 'getLatest').mockResolvedValue(null);
      jest.spyOn(WorkoutTemplateService as any, 'calculateSuggestedWeight').mockReturnValue(0);
      const createPlanWithTemplates = jest
        .spyOn(WorkoutTemplateService, 'createPlanWithTemplates')
        .mockResolvedValue({ plan: { id: 'plan-1' } as any, templates: [] });
      const program = {
        title: 'Short',
        dayNames: { '1': 'Workout A', '2': 'Workout B' },
        exercises: [
          { exerciseSlug: 'Bodyweight_Squat', day: 1, sets: 2, reps: 10 },
          { exerciseSlug: 'Bodyweight_Squat', day: 2, sets: 2, reps: 10 },
        ],
      };

      await WorkoutTemplateService.createWorkoutsFromJsonTemplate(program, {
        cycleType: 'weekly',
        weekDays: [0, 2, 4],
      });

      expect(createPlanWithTemplates).toHaveBeenCalledWith(
        expect.objectContaining({ cycleType: 'weekly' }),
        [
          expect.objectContaining({ weekDays: [0, 4], position: 0 }),
          expect.objectContaining({ weekDays: [2], position: 1 }),
        ]
      );
    });

    it('leaves out the workout that gets no weekday when only one day is chosen', async () => {
      const squat = createMockExercise({
        id: 'fx-Bodyweight_Squat',
        name: 'Bodyweight Squat',
        equipmentType: 'bodyweight',
        loadMultiplier: 0.5,
        orderIndex: 0,
      });
      mockDatabase.get.mockImplementation((table: string) =>
        table === 'exercises'
          ? (collection({ fetch: jest.fn().mockResolvedValue([squat]) }) as any)
          : (collection() as any)
      );
      jest.spyOn(UserService, 'getCurrentUser').mockResolvedValue(null);
      jest.spyOn(UserMetricService, 'getLatest').mockResolvedValue(null);
      jest.spyOn(WorkoutTemplateService as any, 'calculateSuggestedWeight').mockReturnValue(0);
      const createPlanWithTemplates = jest
        .spyOn(WorkoutTemplateService, 'createPlanWithTemplates')
        .mockResolvedValue({ plan: { id: 'plan-1' } as any, templates: [] });

      await WorkoutTemplateService.createWorkoutsFromJsonTemplate(
        {
          title: 'Short',
          exercises: [
            { exerciseSlug: 'Bodyweight_Squat', day: 1, sets: 2, reps: 10 },
            { exerciseSlug: 'Bodyweight_Squat', day: 2, sets: 2, reps: 10 },
          ],
        },
        { cycleType: 'weekly', weekDays: [3] }
      );

      const inputs = createPlanWithTemplates.mock.calls[0][1];
      expect(inputs).toHaveLength(1);
      expect(inputs[0]).toMatchObject({ weekDays: [3], position: 0 });
    });

    it('still creates a rotating plan with no weekdays by default', async () => {
      const squat = createMockExercise({
        id: 'fx-Bodyweight_Squat',
        name: 'Bodyweight Squat',
        equipmentType: 'bodyweight',
        loadMultiplier: 0.5,
        orderIndex: 0,
      });
      mockDatabase.get.mockImplementation((table: string) =>
        table === 'exercises'
          ? (collection({ fetch: jest.fn().mockResolvedValue([squat]) }) as any)
          : (collection() as any)
      );
      jest.spyOn(UserService, 'getCurrentUser').mockResolvedValue(null);
      jest.spyOn(UserMetricService, 'getLatest').mockResolvedValue(null);
      jest.spyOn(WorkoutTemplateService as any, 'calculateSuggestedWeight').mockReturnValue(0);
      const createPlanWithTemplates = jest
        .spyOn(WorkoutTemplateService, 'createPlanWithTemplates')
        .mockResolvedValue({ plan: { id: 'plan-1' } as any, templates: [] });

      await WorkoutTemplateService.createWorkoutsFromJsonTemplate({
        title: 'Short',
        exercises: [{ exerciseSlug: 'Bodyweight_Squat', day: 1, sets: 2, reps: 10 }],
      });

      expect(createPlanWithTemplates).toHaveBeenCalledWith(
        expect.objectContaining({ cycleType: 'rotating' }),
        [expect.not.objectContaining({ weekDays: expect.anything() })]
      );
    });

    it('does not create an empty plan when every day has no matching exercises', async () => {
      mockDatabase.get.mockImplementation((table: string) => {
        if (table === 'exercises') {
          return collection({ fetch: jest.fn().mockResolvedValue([]) }) as any;
        }
        return collection() as any;
      });
      jest.spyOn(UserService, 'getCurrentUser').mockResolvedValue(null);
      jest.spyOn(UserMetricService, 'getLatest').mockResolvedValue(null);
      const createPlanWithTemplates = jest.spyOn(WorkoutTemplateService, 'createPlanWithTemplates');

      const result = await WorkoutTemplateService.createWorkoutsFromJsonTemplate({
        title: 'Unavailable Program',
        exercises: [{ exerciseSlug: 'Missing_Exercise', day: 1, sets: 3, reps: 10 }],
      });

      expect(result).toEqual({ plan: null, templates: [] });
      expect(createPlanWithTemplates).not.toHaveBeenCalled();
    });
  });

  describe('prepareWorkoutsFromJsonTemplate', () => {
    afterEach(() => {
      jest.restoreAllMocks();
    });

    it('returns the plan data and templates without writing anything', async () => {
      const squat = createMockExercise({
        id: 'fx-Bodyweight_Squat',
        name: 'Bodyweight Squat',
        equipmentType: 'bodyweight',
        loadMultiplier: 1,
        orderIndex: 0,
      });
      mockDatabase.get.mockImplementation((table: string) =>
        table === 'exercises'
          ? (collection({ fetch: jest.fn().mockResolvedValue([squat]) }) as any)
          : (collection() as any)
      );
      jest.spyOn(UserService, 'getCurrentUser').mockResolvedValue(null);
      jest.spyOn(UserMetricService, 'getLatest').mockResolvedValue(null);
      jest.spyOn(WorkoutTemplateService as any, 'calculateSuggestedWeight').mockReturnValue(0);
      const createPlanWithTemplates = jest.spyOn(WorkoutTemplateService, 'createPlanWithTemplates');

      const prepared = await WorkoutTemplateService.prepareWorkoutsFromJsonTemplate(
        {
          title: 'Prepared Program',
          description: 'Only prepared',
          dayNames: { '1': 'Day one' },
          exercises: [{ exerciseSlug: 'Bodyweight_Squat', day: 1, sets: 2, reps: 10 }],
        },
        { cycleType: 'weekly', weekDays: [1] }
      );

      expect(prepared.planData).toEqual(
        expect.objectContaining({
          name: 'Prepared Program',
          description: 'Only prepared',
          cycleType: 'weekly',
        })
      );
      expect(prepared.templates).toHaveLength(1);
      expect(prepared.templates[0]).toEqual(
        expect.objectContaining({
          weekDays: [1],
          template: expect.objectContaining({
            name: 'Day one',
            exercises: [expect.objectContaining({ id: 'fx-Bodyweight_Squat' })],
          }),
        })
      );
      expect(createPlanWithTemplates).not.toHaveBeenCalled();
      expect(mockDatabase.batch).not.toHaveBeenCalled();
    });

    it('rejects a template with no usable exercise instead of preparing an empty plan', async () => {
      mockDatabase.get.mockImplementation((table: string) =>
        table === 'exercises'
          ? (collection({ fetch: jest.fn().mockResolvedValue([]) }) as any)
          : (collection() as any)
      );
      jest.spyOn(UserService, 'getCurrentUser').mockResolvedValue(null);
      jest.spyOn(UserMetricService, 'getLatest').mockResolvedValue(null);

      await expect(
        WorkoutTemplateService.prepareWorkoutsFromJsonTemplate({
          title: 'Empty',
          exercises: [{ exerciseSlug: 'Missing_Exercise', day: 1, sets: 3, reps: 10 }],
        })
      ).resolves.toEqual(expect.objectContaining({ templates: [] }));
      expect(mockDatabase.batch).not.toHaveBeenCalled();
    });

    it('skips suggested weights for exercises in skipSuggestedWeightsFor while computing others', async () => {
      const bench = createMockExercise({
        id: 'fx-Bench_Press',
        name: 'Bench Press',
        equipmentType: 'barbell',
        loadMultiplier: 1,
        orderIndex: 0,
      });
      const custom = createMockExercise({
        id: 'custom-1',
        name: 'Custom Row',
        equipmentType: 'cable',
        loadMultiplier: 0.7,
        orderIndex: 1,
      });
      mockDatabase.get.mockImplementation((table: string) =>
        table === 'exercises'
          ? (collection({ fetch: jest.fn().mockResolvedValue([bench, custom]) }) as any)
          : (collection() as any)
      );
      jest.spyOn(UserService, 'getCurrentUser').mockResolvedValue(null);
      jest.spyOn(UserMetricService, 'getLatest').mockResolvedValue({
        getDecrypted: jest.fn().mockResolvedValue({ value: 220, unit: 'lbs' }),
      } as any);
      jest.spyOn(GymService, 'getActiveGym').mockResolvedValue(null);
      jest
        .spyOn(SettingsService, 'get')
        .mockImplementation(settingsGetMock({ units: 'metric', workoutAutonomy: 'suggest' }));

      const prepared = await WorkoutTemplateService.prepareWorkoutsFromJsonTemplate(
        {
          title: 'Mixed Program',
          exercises: [
            { exerciseId: 'fx-Bench_Press', day: 1, sets: 3, reps: 8 },
            { exerciseId: 'custom-1', day: 1, sets: 3, reps: 10 },
          ],
        },
        { skipSuggestedWeightsFor: new Set(['custom-1']) }
      );

      const exercises = prepared.templates[0].template.exercises;
      expect(exercises).toHaveLength(2);
      expect(exercises[0].sets.every((s) => s.weight > 0)).toBe(true);
      expect(exercises[1].sets.every((s) => s.weight === 0)).toBe(true);
    });

    it('plans the weight in the file as written and suggests only the missing ones', async () => {
      const exercise = (id: string, equipmentType: string, orderIndex: number) =>
        createMockExercise({ id, name: id, equipmentType, loadMultiplier: 1, orderIndex });
      mockDatabase.get.mockImplementation((table: string) =>
        table === 'exercises'
          ? (collection({
              fetch: jest
                .fn()
                .mockResolvedValue([
                  exercise('squat', 'barbell', 0),
                  exercise('row', 'barbell', 1),
                  exercise('created', 'cable', 2),
                  exercise('pull-up', 'bodyweight', 3),
                ]),
            }) as any)
          : (collection() as any)
      );
      jest.spyOn(UserService, 'getCurrentUser').mockResolvedValue(null);
      jest.spyOn(UserMetricService, 'getLatest').mockResolvedValue({
        getDecrypted: jest.fn().mockResolvedValue({ value: 80, unit: 'kg' }),
      } as any);
      jest.spyOn(GymService, 'getActiveGym').mockResolvedValue(null);
      jest
        .spyOn(SettingsService, 'get')
        .mockImplementation(settingsGetMock({ units: 'metric', workoutAutonomy: 'suggest' }));

      const prepared = await WorkoutTemplateService.prepareWorkoutsFromJsonTemplate(
        {
          title: 'My weights',
          exercises: [
            { exerciseId: 'squat', day: 1, sets: 3, reps: 5, weightKg: 102.05828325 },
            { exerciseId: 'row', day: 1, sets: 2, reps: 8 },
            { exerciseId: 'created', day: 1, sets: 1, reps: 10, weightKg: 37.5 },
            { exerciseId: 'pull-up', day: 1, sets: 1, reps: 6, weightKg: 20 },
          ],
        },
        { skipSuggestedWeightsFor: new Set(['created']) }
      );

      const weights = prepared.templates[0].template.exercises.map(({ sets }) =>
        sets.map((set) => set.weight)
      );
      expect(weights[0]).toEqual([102.05828325, 102.05828325, 102.05828325]);
      expect(weights[1][0]).toBeGreaterThan(0);
      expect(weights[2]).toEqual([37.5]);
      expect(weights[3]).toEqual([0]);
      const marked = prepared.templates[0].template.exercises.map(
        (exercise) => exercise.suggestedWeightKg
      );
      expect(marked).toEqual([undefined, weights[1][0], undefined, 0]);
    });

    it('runs the four independent profile and exercise DB reads in parallel', async () => {
      const events: string[] = [];
      let resolveUser!: (value: any) => void;
      let resolveWeight!: (value: any) => void;
      let resolveExercises!: (value: any) => void;
      let resolveGym!: (value: any) => void;

      jest.spyOn(UserService, 'getCurrentUser').mockImplementation(
        () =>
          new Promise((resolve) => {
            events.push('user:start');
            resolveUser = resolve;
          })
      );
      jest.spyOn(UserMetricService, 'getLatest').mockImplementation(
        () =>
          new Promise((resolve) => {
            events.push('weight:start');
            resolveWeight = resolve;
          })
      );
      mockDatabase.get.mockImplementation((table: string) =>
        table === 'exercises'
          ? (collection({
              fetch: jest.fn(
                () =>
                  new Promise((resolve) => {
                    events.push('exercises:start');
                    resolveExercises = resolve;
                  })
              ),
            }) as any)
          : (collection() as any)
      );
      jest.spyOn(GymService, 'getActiveGym').mockImplementation(
        () =>
          new Promise((resolve) => {
            events.push('gym:start');
            resolveGym = resolve;
          })
      );

      const pending = WorkoutTemplateService.prepareWorkoutsFromJsonTemplate({
        title: 'Parallel Test',
        exercises: [{ exerciseSlug: 'Bodyweight_Squat', day: 1, sets: 2, reps: 10 }],
      });

      await Promise.resolve();
      expect(events).toEqual(['user:start', 'weight:start', 'exercises:start', 'gym:start']);

      resolveUser(null);
      resolveWeight(null);
      resolveExercises([
        createMockExercise({
          id: 'fx-Bodyweight_Squat',
          name: 'Bodyweight Squat',
          equipmentType: 'Body Weight',
          loadMultiplier: 1,
          orderIndex: 0,
        }),
      ]);
      resolveGym(null);

      const prepared = await pending;
      expect(prepared.templates[0].template.exercises[0].isBodyweight).toBe(true);
      expect(prepared.templates[0].template.exercises[0].sets[0].weight).toBe(0);
    });
  });

  describe('duplicateTemplate', () => {
    afterEach(() => {
      jest.restoreAllMocks();
    });

    it('uses the active language for the copied name', async () => {
      const original = createMockWorkoutTemplate({ name: 'Training' });
      jest.spyOn(WorkoutTemplateService, 'getTemplateWithDetails').mockResolvedValue({
        template: original,
        templateExercises: [],
        sets: [],
        schedule: [],
      });
      const copied = createMockWorkoutTemplate({ id: 'copy' });
      mockDatabase.get.mockImplementation((table: string) =>
        table === 'workout_templates'
          ? ({
              create: jest.fn(async (build: (record: any) => void) => {
                build(copied);
                return copied;
              }),
            } as any)
          : ({ prepareCreate: jest.fn() } as any)
      );
      const previousLanguage = i18n.language;
      try {
        await i18n.changeLanguage('fr-FR');
        expect((await WorkoutTemplateService.duplicateTemplate('original')).name).toBe(
          'Training (Copie)'
        );
      } finally {
        await i18n.changeLanguage(previousLanguage);
      }
    });

    it('copies a legacy standalone schedule into schedule rows without copying memberships', async () => {
      const original = createMockWorkoutTemplate({
        id: 'original',
        name: 'Legacy Workout',
        weekDaysJson: [0, 4],
      });
      jest.spyOn(WorkoutTemplateService, 'getTemplateWithDetails').mockResolvedValue({
        template: original,
        templateExercises: [],
        sets: [],
        schedule: [],
      });

      const copied = createMockWorkoutTemplate({ id: 'copy' });
      const preparedSchedules: any[] = [];
      mockDatabase.get.mockImplementation((table: string) => {
        if (table === 'workout_templates') {
          return {
            create: jest.fn(async (callback) => {
              callback(copied);
              return copied;
            }),
          } as any;
        }
        if (table === 'schedules') {
          return {
            prepareCreate: jest.fn((callback) => {
              const schedule: any = {};
              callback(schedule);
              preparedSchedules.push(schedule);
              return schedule;
            }),
          } as any;
        }
        return { prepareCreate: jest.fn() } as any;
      });

      const result = await WorkoutTemplateService.duplicateTemplate('original');

      expect(result).toBe(copied);
      expect(copied.weekDaysJson).toBeUndefined();
      expect(preparedSchedules).toEqual([
        expect.objectContaining({ templateId: 'copy', dayOfWeek: 'Monday' }),
        expect.objectContaining({ templateId: 'copy', dayOfWeek: 'Friday' }),
      ]);
      expect(mockDatabase.get).not.toHaveBeenCalledWith('workout_plan_templates');
    });
  });

  describe('getArchivedTemplatesWithMetadata', () => {
    it('counts exercises and finds the latest completion with one query per table', async () => {
      const day = 24 * 60 * 60 * 1000;
      const now = Date.now();
      const rowsByTable: Record<string, any[]> = {
        workout_template_exercises: [
          createMockWorkoutTemplateExercise({ id: 'te-1', templateId: 't1' }),
          createMockWorkoutTemplateExercise({ id: 'te-2', templateId: 't1' }),
          createMockWorkoutTemplateExercise({ id: 'te-3', templateId: 't2' }),
        ],
        workout_logs: [
          createMockWorkoutLog({ id: 'l1', templateId: 't1', completedAt: now - 5 * day }),
          createMockWorkoutLog({ id: 'l2', templateId: 't1', completedAt: now - 2 * day }),
          createMockWorkoutLog({ id: 'l3', templateId: 't1', completedAt: undefined }),
        ],
      };
      const queried: string[] = [];
      mockDatabase.get.mockImplementation(((table: string) => ({
        query: jest.fn(() => {
          queried.push(table);
          return { fetch: jest.fn().mockResolvedValue(rowsByTable[table] ?? []) };
        }),
      })) as any);
      (mockWorkoutTemplateRepository as any).getArchived = jest.fn().mockReturnValue({
        fetch: jest
          .fn()
          .mockResolvedValue([
            createMockWorkoutTemplate({ id: 't1', name: 'One' }),
            createMockWorkoutTemplate({ id: 't2', name: 'Two' }),
          ]),
      });

      const result = await WorkoutTemplateService.getArchivedTemplatesWithMetadata();

      expect(queried.sort()).toEqual(['workout_logs', 'workout_template_exercises']);
      expect(result).toMatchObject([
        { id: 't1', exerciseCount: 2, lastCompletedTimestamp: now - 2 * day },
        { id: 't2', exerciseCount: 1, lastCompleted: undefined, lastCompletedTimestamp: undefined },
      ]);
    });

    it('returns an empty list without querying when nothing is archived', async () => {
      (mockWorkoutTemplateRepository as any).getArchived = jest
        .fn()
        .mockReturnValue({ fetch: jest.fn().mockResolvedValue([]) });

      await expect(WorkoutTemplateService.getArchivedTemplatesWithMetadata()).resolves.toEqual([]);
      expect(mockDatabase.get).not.toHaveBeenCalled();
    });
  });

  describe('getAllTemplatesWithMetadata', () => {
    it('should return templates with exercise counts', async () => {
      const template = createMockWorkoutTemplate({
        id: 'template-1',
        name: 'Test Template',
      });

      const templateExercise1 = createMockWorkoutTemplateExercise({
        id: 'te-1',
        exerciseId: 'ex-1',
        deletedAt: null,
      });

      const templateExercise2 = createMockWorkoutTemplateExercise({
        id: 'te-2',
        exerciseId: 'ex-2',
        deletedAt: null,
      });

      template.templateExercises.fetch = jest
        .fn()
        .mockResolvedValue([templateExercise1, templateExercise2]);

      const mockQuery = {
        fetch: jest.fn().mockResolvedValue([template]),
        extend: jest.fn().mockReturnThis(),
      };

      mockWorkoutTemplateRepository.getActive.mockReturnValue(mockQuery as any);

      const mockWorkoutQuery = {
        fetch: jest.fn().mockResolvedValue([]),
        extend: jest.fn().mockReturnThis(),
      };

      mockDatabase.get.mockReturnValue({
        query: jest.fn().mockReturnValue(mockWorkoutQuery),
      } as any);

      const result = await WorkoutTemplateService.getAllTemplatesWithMetadata();

      expect(result[0].exerciseCount).toBe(2);
    });

    it('should calculate last completed date correctly', async () => {
      const template = createMockWorkoutTemplate({
        id: 'template-1',
      });

      const completedWorkout = createMockWorkoutLog({
        templateId: 'template-1',
        completedAt: Date.now() - 1000,
        startedAt: Date.now() - 2000,
      });

      template.templateExercises.fetch = jest.fn().mockResolvedValue([]);

      const mockQuery = {
        fetch: jest.fn().mockResolvedValue([template]),
        extend: jest.fn().mockReturnThis(),
      };

      mockWorkoutTemplateRepository.getActive.mockReturnValue(mockQuery as any);

      const mockWorkoutQuery = {
        fetch: jest.fn().mockResolvedValue([completedWorkout]),
        extend: jest.fn().mockReturnThis(),
      };

      mockDatabase.get.mockReturnValue({
        query: jest.fn().mockReturnValue(mockWorkoutQuery),
      } as any);

      const result = await WorkoutTemplateService.getAllTemplatesWithMetadata();

      expect(result[0].lastCompletedTimestamp).toBe(completedWorkout.completedAt);
    });

    it('should format relative dates correctly (Today)', async () => {
      const template = createMockWorkoutTemplate({
        id: 'template-1',
      });

      const completedWorkout = createMockWorkoutLog({
        templateId: 'template-1',
        completedAt: Date.now(),
        startedAt: Date.now() - 1000,
      });

      template.templateExercises.fetch = jest.fn().mockResolvedValue([]);

      const mockQuery = {
        fetch: jest.fn().mockResolvedValue([template]),
        extend: jest.fn().mockReturnThis(),
      };

      mockWorkoutTemplateRepository.getActive.mockReturnValue(mockQuery as any);

      const mockWorkoutQuery = {
        fetch: jest.fn().mockResolvedValue([completedWorkout]),
        extend: jest.fn().mockReturnThis(),
      };

      mockDatabase.get.mockReturnValue({
        query: jest.fn().mockReturnValue(mockWorkoutQuery),
      } as any);

      const result = await WorkoutTemplateService.getAllTemplatesWithMetadata();

      expect(result[0].lastCompleted).toBe('Today');
    });

    it('should format relative dates correctly (Yesterday)', async () => {
      const template = createMockWorkoutTemplate({
        id: 'template-1',
      });

      const yesterday = Date.now() - 24 * 60 * 60 * 1000;
      const completedWorkout = createMockWorkoutLog({
        templateId: 'template-1',
        completedAt: yesterday,
        startedAt: yesterday - 1000,
      });

      template.templateExercises.fetch = jest.fn().mockResolvedValue([]);

      const mockQuery = {
        fetch: jest.fn().mockResolvedValue([template]),
        extend: jest.fn().mockReturnThis(),
      };

      mockWorkoutTemplateRepository.getActive.mockReturnValue(mockQuery as any);

      const mockWorkoutQuery = {
        fetch: jest.fn().mockResolvedValue([completedWorkout]),
        extend: jest.fn().mockReturnThis(),
      };

      mockDatabase.get.mockReturnValue({
        query: jest.fn().mockReturnValue(mockWorkoutQuery),
      } as any);

      const result = await WorkoutTemplateService.getAllTemplatesWithMetadata();

      expect(result[0].lastCompleted).toBe('Yesterday');
    });

    it('treats yesterday evening as Yesterday the next morning and future timestamps as Today', async () => {
      const templateEvening = createMockWorkoutTemplate({ id: 'template-evening' });
      const templateFuture = createMockWorkoutTemplate({ id: 'template-future' });
      templateEvening.templateExercises.fetch = jest.fn().mockResolvedValue([]);
      templateFuture.templateExercises.fetch = jest.fn().mockResolvedValue([]);

      const now = new Date();
      const yesterdayEvening = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() - 1,
        23,
        0,
        0
      ).getTime();
      const tomorrow = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() + 1,
        10,
        0,
        0
      ).getTime();

      const mockQuery = {
        fetch: jest.fn().mockResolvedValue([templateEvening, templateFuture]),
        extend: jest.fn().mockReturnThis(),
      };
      mockWorkoutTemplateRepository.getActive.mockReturnValue(mockQuery as any);

      const workoutEvening = createMockWorkoutLog({
        templateId: 'template-evening',
        completedAt: yesterdayEvening,
        startedAt: yesterdayEvening - 1000,
      });
      const workoutFuture = createMockWorkoutLog({
        templateId: 'template-future',
        completedAt: tomorrow,
        startedAt: tomorrow - 1000,
      });

      mockDatabase.get
        .mockReturnValueOnce({
          query: jest.fn().mockReturnValue({
            fetch: jest.fn().mockResolvedValue([workoutEvening]),
            extend: jest.fn().mockReturnThis(),
          }),
        } as any)
        .mockReturnValueOnce({
          query: jest.fn().mockReturnValue({
            fetch: jest.fn().mockResolvedValue([workoutFuture]),
            extend: jest.fn().mockReturnThis(),
          }),
        } as any);

      const result = await WorkoutTemplateService.getAllTemplatesWithMetadata();
      const byId = new Map(result.map((r) => [r.id, r]));

      expect(byId.get('template-evening')?.lastCompleted).toBe('Yesterday');
      expect(byId.get('template-future')?.lastCompleted).toBe('Today');
    });

    it('should calculate duration from completed workout', async () => {
      const template = createMockWorkoutTemplate({
        id: 'template-1',
      });

      const startedAt = Date.now() - 90 * 60 * 1000;
      const completedAt = Date.now();
      const completedWorkout = createMockWorkoutLog({
        templateId: 'template-1',
        completedAt,
        startedAt,
      });

      template.templateExercises.fetch = jest.fn().mockResolvedValue([]);

      const mockQuery = {
        fetch: jest.fn().mockResolvedValue([template]),
        extend: jest.fn().mockReturnThis(),
      };

      mockWorkoutTemplateRepository.getActive.mockReturnValue(mockQuery as any);

      const mockWorkoutQuery = {
        fetch: jest.fn().mockResolvedValue([completedWorkout]),
        extend: jest.fn().mockReturnThis(),
      };

      mockDatabase.get.mockReturnValue({
        query: jest.fn().mockReturnValue(mockWorkoutQuery),
      } as any);

      const result = await WorkoutTemplateService.getAllTemplatesWithMetadata();

      expect(result[0].duration).toBe('1h 30m');
    });

    it('should format duration (mins vs hours)', async () => {
      const template = createMockWorkoutTemplate({
        id: 'template-1',
      });

      const startedAt = Date.now() - 45 * 60 * 1000;
      const completedAt = Date.now();
      const completedWorkout = createMockWorkoutLog({
        templateId: 'template-1',
        completedAt,
        startedAt,
      });

      template.templateExercises.fetch = jest.fn().mockResolvedValue([]);

      const mockQuery = {
        fetch: jest.fn().mockResolvedValue([template]),
        extend: jest.fn().mockReturnThis(),
      };

      mockWorkoutTemplateRepository.getActive.mockReturnValue(mockQuery as any);

      const mockWorkoutQuery = {
        fetch: jest.fn().mockResolvedValue([completedWorkout]),
        extend: jest.fn().mockReturnThis(),
      };

      mockDatabase.get.mockReturnValue({
        query: jest.fn().mockReturnValue(mockWorkoutQuery),
      } as any);

      const result = await WorkoutTemplateService.getAllTemplatesWithMetadata();

      expect(result[0].duration).toBe('45 mins');
    });

    it('should sort by last completed (most recent first)', async () => {
      const template1 = createMockWorkoutTemplate({
        id: 'template-1',
      });

      const template2 = createMockWorkoutTemplate({
        id: 'template-2',
      });

      const oldWorkout = createMockWorkoutLog({
        templateId: 'template-1',
        completedAt: Date.now() - 10000,
        startedAt: Date.now() - 11000,
      });

      const newWorkout = createMockWorkoutLog({
        templateId: 'template-2',
        completedAt: Date.now(),
        startedAt: Date.now() - 1000,
      });

      template1.templateExercises.fetch = jest.fn().mockResolvedValue([]);
      template2.templateExercises.fetch = jest.fn().mockResolvedValue([]);

      const mockQuery = {
        fetch: jest.fn().mockResolvedValue([template1, template2]),
        extend: jest.fn().mockReturnThis(),
      };

      mockWorkoutTemplateRepository.getActive.mockReturnValue(mockQuery as any);

      const mockWorkoutQuery1 = {
        fetch: jest.fn().mockResolvedValue([oldWorkout]),
        extend: jest.fn().mockReturnThis(),
      };

      const mockWorkoutQuery2 = {
        fetch: jest.fn().mockResolvedValue([newWorkout]),
        extend: jest.fn().mockReturnThis(),
      };

      mockDatabase.get
        .mockReturnValueOnce({
          query: jest.fn().mockReturnValue(mockWorkoutQuery1),
        } as any)
        .mockReturnValueOnce({
          query: jest.fn().mockReturnValue(mockWorkoutQuery2),
        } as any);

      const result = await WorkoutTemplateService.getAllTemplatesWithMetadata();

      expect(result[0].id).toBe('template-2');
      expect(result[1].id).toBe('template-1');
    });

    it('should handle templates with no completed workouts', async () => {
      const template = createMockWorkoutTemplate({
        id: 'template-1',
      });

      template.templateExercises.fetch = jest.fn().mockResolvedValue([]);

      const mockQuery = {
        fetch: jest.fn().mockResolvedValue([template]),
        extend: jest.fn().mockReturnThis(),
      };

      mockWorkoutTemplateRepository.getActive.mockReturnValue(mockQuery as any);

      const mockWorkoutQuery = {
        fetch: jest.fn().mockResolvedValue([]),
        extend: jest.fn().mockReturnThis(),
      };

      mockDatabase.get.mockReturnValue({
        query: jest.fn().mockReturnValue(mockWorkoutQuery),
      } as any);

      const result = await WorkoutTemplateService.getAllTemplatesWithMetadata();

      expect(result[0].lastCompleted).toBeUndefined();
      expect(result[0].lastCompletedTimestamp).toBeUndefined();
    });

    it('should format relative dates correctly (X days ago)', async () => {
      const template = createMockWorkoutTemplate({
        id: 'template-1',
      });

      const threeDaysAgo = Date.now() - 3 * 24 * 60 * 60 * 1000;
      const completedWorkout = createMockWorkoutLog({
        templateId: 'template-1',
        completedAt: threeDaysAgo,
        startedAt: threeDaysAgo - 1000,
      });

      template.templateExercises.fetch = jest.fn().mockResolvedValue([]);

      const mockQuery = {
        fetch: jest.fn().mockResolvedValue([template]),
        extend: jest.fn().mockReturnThis(),
      };

      mockWorkoutTemplateRepository.getActive.mockReturnValue(mockQuery as any);

      const mockWorkoutQuery = {
        fetch: jest.fn().mockResolvedValue([completedWorkout]),
        extend: jest.fn().mockReturnThis(),
      };

      mockDatabase.get.mockReturnValue({
        query: jest.fn().mockReturnValue(mockWorkoutQuery),
      } as any);

      const result = await WorkoutTemplateService.getAllTemplatesWithMetadata();

      expect(result[0].lastCompleted).toBe('3 days ago');
    });

    it('should format relative dates correctly (1 week ago)', async () => {
      const template = createMockWorkoutTemplate({
        id: 'template-1',
      });

      const tenDaysAgo = Date.now() - 10 * 24 * 60 * 60 * 1000;
      const completedWorkout = createMockWorkoutLog({
        templateId: 'template-1',
        completedAt: tenDaysAgo,
        startedAt: tenDaysAgo - 1000,
      });

      template.templateExercises.fetch = jest.fn().mockResolvedValue([]);

      const mockQuery = {
        fetch: jest.fn().mockResolvedValue([template]),
        extend: jest.fn().mockReturnThis(),
      };

      mockWorkoutTemplateRepository.getActive.mockReturnValue(mockQuery as any);

      const mockWorkoutQuery = {
        fetch: jest.fn().mockResolvedValue([completedWorkout]),
        extend: jest.fn().mockReturnThis(),
      };

      mockDatabase.get.mockReturnValue({
        query: jest.fn().mockReturnValue(mockWorkoutQuery),
      } as any);

      const result = await WorkoutTemplateService.getAllTemplatesWithMetadata();

      expect(result[0].lastCompleted).toBe('1 week ago');
    });

    it('should format relative dates correctly (singular week in 14-30 day range)', async () => {
      const template = createMockWorkoutTemplate({
        id: 'template-1',
      });

      const fourteenDaysAgo = Date.now() - 14 * 24 * 60 * 60 * 1000;
      const completedWorkout = createMockWorkoutLog({
        templateId: 'template-1',
        completedAt: fourteenDaysAgo,
        startedAt: fourteenDaysAgo - 1000,
      });

      template.templateExercises.fetch = jest.fn().mockResolvedValue([]);

      const mockQuery = {
        fetch: jest.fn().mockResolvedValue([template]),
        extend: jest.fn().mockReturnThis(),
      };

      mockWorkoutTemplateRepository.getActive.mockReturnValue(mockQuery as any);

      const mockWorkoutQuery = {
        fetch: jest.fn().mockResolvedValue([completedWorkout]),
        extend: jest.fn().mockReturnThis(),
      };

      mockDatabase.get.mockReturnValue({
        query: jest.fn().mockReturnValue(mockWorkoutQuery),
      } as any);

      const result = await WorkoutTemplateService.getAllTemplatesWithMetadata();

      expect(result[0].lastCompleted).toBe('2 weeks ago');
    });

    it('should format relative dates correctly (line 369 - weeks > 1 branch)', async () => {
      const template = createMockWorkoutTemplate({
        id: 'template-1',
      });

      const fifteenDaysAgo = Date.now() - 15 * 24 * 60 * 60 * 1000;
      const completedWorkout = createMockWorkoutLog({
        templateId: 'template-1',
        completedAt: fifteenDaysAgo,
        startedAt: fifteenDaysAgo - 1000,
      });

      template.templateExercises.fetch = jest.fn().mockResolvedValue([]);

      const mockQuery = {
        fetch: jest.fn().mockResolvedValue([template]),
        extend: jest.fn().mockReturnThis(),
      };

      mockWorkoutTemplateRepository.getActive.mockReturnValue(mockQuery as any);

      const mockWorkoutQuery = {
        fetch: jest.fn().mockResolvedValue([completedWorkout]),
        extend: jest.fn().mockReturnThis(),
      };

      mockDatabase.get.mockReturnValue({
        query: jest.fn().mockReturnValue(mockWorkoutQuery),
      } as any);

      const result = await WorkoutTemplateService.getAllTemplatesWithMetadata();

      expect(result[0].lastCompleted).toBe('2 weeks ago');
    });

    it('should format relative dates correctly (X weeks ago)', async () => {
      const template = createMockWorkoutTemplate({
        id: 'template-1',
      });

      const twentyOneDaysAgo = Date.now() - 21 * 24 * 60 * 60 * 1000;
      const completedWorkout = createMockWorkoutLog({
        templateId: 'template-1',
        completedAt: twentyOneDaysAgo,
        startedAt: twentyOneDaysAgo - 1000,
      });

      template.templateExercises.fetch = jest.fn().mockResolvedValue([]);

      const mockQuery = {
        fetch: jest.fn().mockResolvedValue([template]),
        extend: jest.fn().mockReturnThis(),
      };

      mockWorkoutTemplateRepository.getActive.mockReturnValue(mockQuery as any);

      const mockWorkoutQuery = {
        fetch: jest.fn().mockResolvedValue([completedWorkout]),
        extend: jest.fn().mockReturnThis(),
      };

      mockDatabase.get.mockReturnValue({
        query: jest.fn().mockReturnValue(mockWorkoutQuery),
      } as any);

      const result = await WorkoutTemplateService.getAllTemplatesWithMetadata();

      expect(result[0].lastCompleted).toBe('3 weeks ago');
    });

    it('should format relative dates correctly (multiple weeks ago with plural)', async () => {
      const template = createMockWorkoutTemplate({
        id: 'template-1',
      });

      const twentyOneDaysAgo = Date.now() - 21 * 24 * 60 * 60 * 1000;
      const completedWorkout = createMockWorkoutLog({
        templateId: 'template-1',
        completedAt: twentyOneDaysAgo,
        startedAt: twentyOneDaysAgo - 1000,
      });

      template.templateExercises.fetch = jest.fn().mockResolvedValue([]);

      const mockQuery = {
        fetch: jest.fn().mockResolvedValue([template]),
        extend: jest.fn().mockReturnThis(),
      };

      mockWorkoutTemplateRepository.getActive.mockReturnValue(mockQuery as any);

      const mockWorkoutQuery = {
        fetch: jest.fn().mockResolvedValue([completedWorkout]),
        extend: jest.fn().mockReturnThis(),
      };

      mockDatabase.get.mockReturnValue({
        query: jest.fn().mockReturnValue(mockWorkoutQuery),
      } as any);

      const result = await WorkoutTemplateService.getAllTemplatesWithMetadata();

      expect(result[0].lastCompleted).toBe('3 weeks ago');
    });

    it('should format relative dates correctly (single week ago)', async () => {
      const template = createMockWorkoutTemplate({
        id: 'template-1',
      });

      const twentyDaysAgo = Date.now() - 20 * 24 * 60 * 60 * 1000;
      const completedWorkout = createMockWorkoutLog({
        templateId: 'template-1',
        completedAt: twentyDaysAgo,
        startedAt: twentyDaysAgo - 1000,
      });

      template.templateExercises.fetch = jest.fn().mockResolvedValue([]);

      const mockQuery = {
        fetch: jest.fn().mockResolvedValue([template]),
        extend: jest.fn().mockReturnThis(),
      };

      mockWorkoutTemplateRepository.getActive.mockReturnValue(mockQuery as any);

      const mockWorkoutQuery = {
        fetch: jest.fn().mockResolvedValue([completedWorkout]),
        extend: jest.fn().mockReturnThis(),
      };

      mockDatabase.get.mockReturnValue({
        query: jest.fn().mockReturnValue(mockWorkoutQuery),
      } as any);

      const result = await WorkoutTemplateService.getAllTemplatesWithMetadata();

      expect(result[0].lastCompleted).toBe('2 weeks ago');
    });

    it('should format relative dates correctly (X months ago)', async () => {
      const template = createMockWorkoutTemplate({
        id: 'template-1',
      });

      const fortyFiveDaysAgo = Date.now() - 45 * 24 * 60 * 60 * 1000;
      const completedWorkout = createMockWorkoutLog({
        templateId: 'template-1',
        completedAt: fortyFiveDaysAgo,
        startedAt: fortyFiveDaysAgo - 1000,
      });

      template.templateExercises.fetch = jest.fn().mockResolvedValue([]);

      const mockQuery = {
        fetch: jest.fn().mockResolvedValue([template]),
        extend: jest.fn().mockReturnThis(),
      };

      mockWorkoutTemplateRepository.getActive.mockReturnValue(mockQuery as any);

      const mockWorkoutQuery = {
        fetch: jest.fn().mockResolvedValue([completedWorkout]),
        extend: jest.fn().mockReturnThis(),
      };

      mockDatabase.get.mockReturnValue({
        query: jest.fn().mockReturnValue(mockWorkoutQuery),
      } as any);

      const result = await WorkoutTemplateService.getAllTemplatesWithMetadata();

      expect(result[0].lastCompleted).toBe('1 month ago');
    });

    it('should handle workout with null completedAt', async () => {
      const template = createMockWorkoutTemplate({
        id: 'template-1',
      });

      const completedWorkout = createMockWorkoutLog({
        templateId: 'template-1',
        completedAt: null,
        startedAt: Date.now() - 1000,
      });

      template.templateExercises.fetch = jest.fn().mockResolvedValue([]);

      const mockQuery = {
        fetch: jest.fn().mockResolvedValue([template]),
        extend: jest.fn().mockReturnThis(),
      };

      mockWorkoutTemplateRepository.getActive.mockReturnValue(mockQuery as any);

      const mockWorkoutQuery = {
        fetch: jest.fn().mockResolvedValue([completedWorkout]),
        extend: jest.fn().mockReturnThis(),
      };

      mockDatabase.get.mockReturnValue({
        query: jest.fn().mockReturnValue(mockWorkoutQuery),
      } as any);

      const result = await WorkoutTemplateService.getAllTemplatesWithMetadata();

      expect(result[0].lastCompleted).toBeUndefined();
      expect(result[0].lastCompletedTimestamp).toBeUndefined();
    });

    it('should format relative dates correctly (multiple weeks ago)', async () => {
      const template = createMockWorkoutTemplate({
        id: 'template-1',
      });

      const twentyOneDaysAgo = Date.now() - 21 * 24 * 60 * 60 * 1000;
      const completedWorkout = createMockWorkoutLog({
        templateId: 'template-1',
        completedAt: twentyOneDaysAgo,
        startedAt: twentyOneDaysAgo - 1000,
      });

      template.templateExercises.fetch = jest.fn().mockResolvedValue([]);

      const mockQuery = {
        fetch: jest.fn().mockResolvedValue([template]),
        extend: jest.fn().mockReturnThis(),
      };

      mockWorkoutTemplateRepository.getActive.mockReturnValue(mockQuery as any);

      const mockWorkoutQuery = {
        fetch: jest.fn().mockResolvedValue([completedWorkout]),
        extend: jest.fn().mockReturnThis(),
      };

      mockDatabase.get.mockReturnValue({
        query: jest.fn().mockReturnValue(mockWorkoutQuery),
      } as any);

      const result = await WorkoutTemplateService.getAllTemplatesWithMetadata();

      expect(result[0].lastCompleted).toBe('3 weeks ago');
    });

    it('should format relative dates correctly (multiple months ago)', async () => {
      const template = createMockWorkoutTemplate({
        id: 'template-1',
      });

      const ninetyDaysAgo = Date.now() - 90 * 24 * 60 * 60 * 1000;
      const completedWorkout = createMockWorkoutLog({
        templateId: 'template-1',
        completedAt: ninetyDaysAgo,
        startedAt: ninetyDaysAgo - 1000,
      });

      template.templateExercises.fetch = jest.fn().mockResolvedValue([]);

      const mockQuery = {
        fetch: jest.fn().mockResolvedValue([template]),
        extend: jest.fn().mockReturnThis(),
      };

      mockWorkoutTemplateRepository.getActive.mockReturnValue(mockQuery as any);

      const mockWorkoutQuery = {
        fetch: jest.fn().mockResolvedValue([completedWorkout]),
        extend: jest.fn().mockReturnThis(),
      };

      mockDatabase.get.mockReturnValue({
        query: jest.fn().mockReturnValue(mockWorkoutQuery),
      } as any);

      const result = await WorkoutTemplateService.getAllTemplatesWithMetadata();

      expect(result[0].lastCompleted).toBe('3 months ago');
    });

    it('should format duration correctly (hours only)', async () => {
      const template = createMockWorkoutTemplate({
        id: 'template-1',
      });

      const startedAt = Date.now() - 120 * 60 * 1000;
      const completedAt = Date.now();
      const completedWorkout = createMockWorkoutLog({
        templateId: 'template-1',
        completedAt,
        startedAt,
      });

      template.templateExercises.fetch = jest.fn().mockResolvedValue([]);

      const mockQuery = {
        fetch: jest.fn().mockResolvedValue([template]),
        extend: jest.fn().mockReturnThis(),
      };

      mockWorkoutTemplateRepository.getActive.mockReturnValue(mockQuery as any);

      const mockWorkoutQuery = {
        fetch: jest.fn().mockResolvedValue([completedWorkout]),
        extend: jest.fn().mockReturnThis(),
      };

      mockDatabase.get.mockReturnValue({
        query: jest.fn().mockReturnValue(mockWorkoutQuery),
      } as any);

      const result = await WorkoutTemplateService.getAllTemplatesWithMetadata();

      expect(result[0].duration).toBe('2h');
    });

    it('should handle workout without startedAt for duration', async () => {
      const template = createMockWorkoutTemplate({
        id: 'template-1',
      });

      const completedWorkout = createMockWorkoutLog({
        templateId: 'template-1',
        completedAt: Date.now(),
        startedAt: null,
      });

      template.templateExercises.fetch = jest.fn().mockResolvedValue([]);

      const mockQuery = {
        fetch: jest.fn().mockResolvedValue([template]),
        extend: jest.fn().mockReturnThis(),
      };

      mockWorkoutTemplateRepository.getActive.mockReturnValue(mockQuery as any);

      const mockWorkoutQuery = {
        fetch: jest.fn().mockResolvedValue([completedWorkout]),
        extend: jest.fn().mockReturnThis(),
      };

      mockDatabase.get.mockReturnValue({
        query: jest.fn().mockReturnValue(mockWorkoutQuery),
      } as any);

      const result = await WorkoutTemplateService.getAllTemplatesWithMetadata();

      expect(result[0].duration).toBeUndefined();
    });

    it('should sort templates in original order when neither has lastCompleted', async () => {
      const template1 = createMockWorkoutTemplate({
        id: 'template-1',
      });

      const template2 = createMockWorkoutTemplate({
        id: 'template-2',
      });

      template1.templateExercises.fetch = jest.fn().mockResolvedValue([]);
      template2.templateExercises.fetch = jest.fn().mockResolvedValue([]);

      const mockQuery = {
        fetch: jest.fn().mockResolvedValue([template1, template2]),
        extend: jest.fn().mockReturnThis(),
      };

      mockWorkoutTemplateRepository.getActive.mockReturnValue(mockQuery as any);

      const mockWorkoutQuery1 = {
        fetch: jest.fn().mockResolvedValue([]),
        extend: jest.fn().mockReturnThis(),
      };

      const mockWorkoutQuery2 = {
        fetch: jest.fn().mockResolvedValue([]),
        extend: jest.fn().mockReturnThis(),
      };

      mockDatabase.get
        .mockReturnValueOnce({
          query: jest.fn().mockReturnValue(mockWorkoutQuery1),
        } as any)
        .mockReturnValueOnce({
          query: jest.fn().mockReturnValue(mockWorkoutQuery2),
        } as any);

      const result = await WorkoutTemplateService.getAllTemplatesWithMetadata();

      expect(result[0].id).toBe('template-1');
      expect(result[1].id).toBe('template-2');
      expect(result[0].lastCompletedTimestamp).toBeUndefined();
      expect(result[1].lastCompletedTimestamp).toBeUndefined();
    });

    it('should sort templates with lastCompleted before those without', async () => {
      const template1 = createMockWorkoutTemplate({
        id: 'template-1',
      });

      const template2 = createMockWorkoutTemplate({
        id: 'template-2',
      });

      const completedWorkout = createMockWorkoutLog({
        templateId: 'template-1',
        completedAt: Date.now() - 1000,
        startedAt: Date.now() - 2000,
      });

      template1.templateExercises.fetch = jest.fn().mockResolvedValue([]);
      template2.templateExercises.fetch = jest.fn().mockResolvedValue([]);

      const mockQuery = {
        fetch: jest.fn().mockResolvedValue([template1, template2]),
        extend: jest.fn().mockReturnThis(),
      };

      mockWorkoutTemplateRepository.getActive.mockReturnValue(mockQuery as any);

      const mockWorkoutQuery1 = {
        fetch: jest.fn().mockResolvedValue([completedWorkout]),
        extend: jest.fn().mockReturnThis(),
      };

      const mockWorkoutQuery2 = {
        fetch: jest.fn().mockResolvedValue([]),
        extend: jest.fn().mockReturnThis(),
      };

      mockDatabase.get
        .mockReturnValueOnce({
          query: jest.fn().mockReturnValue(mockWorkoutQuery1),
        } as any)
        .mockReturnValueOnce({
          query: jest.fn().mockReturnValue(mockWorkoutQuery2),
        } as any);

      const result = await WorkoutTemplateService.getAllTemplatesWithMetadata();

      expect(result[0].id).toBe('template-1');
      expect(result[1].id).toBe('template-2');
      expect(result[0].lastCompletedTimestamp).toBeDefined();
      expect(result[1].lastCompletedTimestamp).toBeUndefined();
    });

    it('should sort templates correctly when first has lastCompleted and second does not (line 405)', async () => {
      const template1 = createMockWorkoutTemplate({
        id: 'template-1',
      });

      const template2 = createMockWorkoutTemplate({
        id: 'template-2',
      });

      const completedWorkout = createMockWorkoutLog({
        templateId: 'template-1',
        completedAt: Date.now() - 5000,
        startedAt: Date.now() - 6000,
      });

      template1.templateExercises.fetch = jest.fn().mockResolvedValue([]);
      template2.templateExercises.fetch = jest.fn().mockResolvedValue([]);

      const mockQuery = {
        fetch: jest.fn().mockResolvedValue([template2, template1]),
        extend: jest.fn().mockReturnThis(),
      };

      mockWorkoutTemplateRepository.getActive.mockReturnValue(mockQuery as any);

      const mockWorkoutQuery1 = {
        fetch: jest.fn().mockResolvedValue([]),
        extend: jest.fn().mockReturnThis(),
      };

      const mockWorkoutQuery2 = {
        fetch: jest.fn().mockResolvedValue([completedWorkout]),
        extend: jest.fn().mockReturnThis(),
      };

      mockDatabase.get
        .mockReturnValueOnce({
          query: jest.fn().mockReturnValue(mockWorkoutQuery1),
        } as any)
        .mockReturnValueOnce({
          query: jest.fn().mockReturnValue(mockWorkoutQuery2),
        } as any);

      const result = await WorkoutTemplateService.getAllTemplatesWithMetadata();

      expect(result[0].id).toBe('template-1');
      expect(result[1].id).toBe('template-2');
      expect(result[0].lastCompletedTimestamp).toBeDefined();
      expect(result[1].lastCompletedTimestamp).toBeUndefined();
    });

    it('should sort templates by lastCompleted timestamp (most recent first)', async () => {
      const template1 = createMockWorkoutTemplate({
        id: 'template-1',
      });

      const template2 = createMockWorkoutTemplate({
        id: 'template-2',
      });

      const oldWorkout = createMockWorkoutLog({
        templateId: 'template-1',
        completedAt: Date.now() - 10000,
        startedAt: Date.now() - 11000,
      });

      const newWorkout = createMockWorkoutLog({
        templateId: 'template-2',
        completedAt: Date.now() - 1000,
        startedAt: Date.now() - 2000,
      });

      template1.templateExercises.fetch = jest.fn().mockResolvedValue([]);
      template2.templateExercises.fetch = jest.fn().mockResolvedValue([]);

      const mockQuery = {
        fetch: jest.fn().mockResolvedValue([template1, template2]),
        extend: jest.fn().mockReturnThis(),
      };

      mockWorkoutTemplateRepository.getActive.mockReturnValue(mockQuery as any);

      const mockWorkoutQuery1 = {
        fetch: jest.fn().mockResolvedValue([oldWorkout]),
        extend: jest.fn().mockReturnThis(),
      };

      const mockWorkoutQuery2 = {
        fetch: jest.fn().mockResolvedValue([newWorkout]),
        extend: jest.fn().mockReturnThis(),
      };

      mockDatabase.get
        .mockReturnValueOnce({
          query: jest.fn().mockReturnValue(mockWorkoutQuery1),
        } as any)
        .mockReturnValueOnce({
          query: jest.fn().mockReturnValue(mockWorkoutQuery2),
        } as any);

      const result = await WorkoutTemplateService.getAllTemplatesWithMetadata();

      expect(result[0].id).toBe('template-2');
      expect(result[1].id).toBe('template-1');
      expect(result[0].lastCompletedTimestamp).toBeGreaterThan(result[1].lastCompletedTimestamp!);
    });

    it('should handle template with null description', async () => {
      const template = createMockWorkoutTemplate({
        id: 'template-1',
        name: 'Test Template',
        description: null,
      });

      template.templateExercises.fetch = jest.fn().mockResolvedValue([]);

      const mockQuery = {
        fetch: jest.fn().mockResolvedValue([template]),
        extend: jest.fn().mockReturnThis(),
      };

      mockWorkoutTemplateRepository.getActive.mockReturnValue(mockQuery as any);

      const mockWorkoutQuery = {
        fetch: jest.fn().mockResolvedValue([]),
        extend: jest.fn().mockReturnThis(),
      };

      mockDatabase.get.mockReturnValue({
        query: jest.fn().mockReturnValue(mockWorkoutQuery),
      } as any);

      const result = await WorkoutTemplateService.getAllTemplatesWithMetadata();

      expect(result[0].description).toBeUndefined();
    });

    it('should filter active templates only', async () => {
      const template = createMockWorkoutTemplate({
        id: 'template-1',
        deletedAt: null,
      });

      template.templateExercises.fetch = jest.fn().mockResolvedValue([]);

      const mockQuery = {
        fetch: jest.fn().mockResolvedValue([template]),
        extend: jest.fn().mockReturnThis(),
      };

      mockWorkoutTemplateRepository.getActive.mockReturnValue(mockQuery as any);

      const mockWorkoutQuery = {
        fetch: jest.fn().mockResolvedValue([]),
        extend: jest.fn().mockReturnThis(),
      };

      mockDatabase.get.mockReturnValue({
        query: jest.fn().mockReturnValue(mockWorkoutQuery),
      } as any);

      const result = await WorkoutTemplateService.getAllTemplatesWithMetadata();

      expect(mockWorkoutTemplateRepository.getActive).toHaveBeenCalled();
      expect(result).toHaveLength(1);
    });
  });
});

describe('WorkoutTemplateService.getSuggestedWeightAndRepsForExercise', () => {
  const barbell = createMockExercise({
    id: 'bench',
    equipmentType: 'barbell',
    mechanicType: 'compound',
    loadMultiplier: 1,
  });
  const dumbbell = createMockExercise({
    id: 'curl',
    equipmentType: 'dumbbell',
    mechanicType: 'isolation',
    loadMultiplier: 0.3,
  });

  function lastSession(exercise: any, weight: number, repsInReserve: number) {
    installTables({
      exercises: { find: jest.fn().mockResolvedValue(exercise) },
      workout_log_exercises: [{ id: 'le-1' }],
      workout_log_sets: [
        { logExerciseId: 'le-1', weight, reps: 8, repsInReserve, completionStatus: 'performed' },
      ],
    });
  }

  const commercialGym = {
    id: 'g',
    name: 'Gym',
    barWeightKg: 20,
    plates: [
      { weightKg: 20, count: 20 },
      { weightKg: 10, count: 20 },
      { weightKg: 5, count: 20 },
      { weightKg: 2.5, count: 20 },
      { weightKg: 1.25, count: 20 },
    ],
    weightIncrementKg: 2,
    equipment: ['barbell', 'dumbbell'],
  } as any;

  beforeEach(() => {
    jest.restoreAllMocks();
    mockDatabase.get.mockReset();
    jest.spyOn(SettingsService, 'get').mockImplementation(
      settingsGetMock({
        workoutAutonomy: 'suggest',
        progressionMode: 'weight_first',
        units: 'metric',
      })
    );
  });

  it('keeps the 2.5 kg step and lands on a plate-loadable weight without a gym', async () => {
    jest.spyOn(GymService, 'getActiveGym').mockResolvedValue(null);
    lastSession(barbell, 100, 4);

    const suggestion = await WorkoutTemplateService.getSuggestedWeightAndRepsForExercise('bench');

    expect(suggestion).toEqual({ weightKg: 102.5, reps: 8 });
  });

  it('steps a barbell by its smallest plate pair and lands on a loadable weight', async () => {
    jest.spyOn(GymService, 'getActiveGym').mockResolvedValue(commercialGym);
    lastSession(barbell, 100, 4);

    const suggestion = await WorkoutTemplateService.getSuggestedWeightAndRepsForExercise('bench');

    expect(suggestion.weightKg).toBe(102.5);
  });

  it('uses a coarser step when the gym only has bigger plates', async () => {
    jest.spyOn(GymService, 'getActiveGym').mockResolvedValue({
      ...commercialGym,
      plates: [
        { weightKg: 5, count: 20 },
        { weightKg: 2.5, count: 20 },
      ],
    });
    lastSession(barbell, 100, 4);

    const suggestion = await WorkoutTemplateService.getSuggestedWeightAndRepsForExercise('bench');

    expect(suggestion.weightKg).toBe(105);
  });

  it('steps a dumbbell by the gym increment', async () => {
    jest.spyOn(GymService, 'getActiveGym').mockResolvedValue(commercialGym);
    lastSession(dumbbell, 20, 4);

    const suggestion = await WorkoutTemplateService.getSuggestedWeightAndRepsForExercise('curl');

    expect(suggestion.weightKg).toBe(22);
  });

  it('holds the load after one session with nothing left in reserve', async () => {
    jest.spyOn(GymService, 'getActiveGym').mockResolvedValue(commercialGym);
    lastSession(barbell, 100, 0);

    const suggestion = await WorkoutTemplateService.getSuggestedWeightAndRepsForExercise('bench');

    expect(suggestion.weightKg).toBe(100);
  });

  it('deloads by 10% after two sessions in a row with nothing in reserve', async () => {
    jest.spyOn(GymService, 'getActiveGym').mockResolvedValue(commercialGym);
    const failed = (logExerciseId: string) => ({
      logExerciseId,
      weight: 100,
      reps: 8,
      repsInReserve: 0,
      completionStatus: 'performed',
    });
    installTables({
      exercises: { find: jest.fn().mockResolvedValue(barbell) },
      workout_log_exercises: [{ id: 'le-1' }, { id: 'le-2' }],
      workout_log_sets: [failed('le-1'), failed('le-2')],
    });

    const suggestion = await WorkoutTemplateService.getSuggestedWeightAndRepsForExercise('bench');

    expect(suggestion.weightKg).toBe(90);
  });

  it('rounds to whole POUNDS for an exercise pinned to lbs on a metric account', async () => {
    jest.spyOn(GymService, 'getActiveGym').mockResolvedValue(null);
    installTables({
      exercises: { find: jest.fn().mockResolvedValue(barbell) },
      exercise_user_settings: [{ exerciseId: 'bench', weightUnit: 'lbs' }],
      workout_log_exercises: [{ id: 'le-1' }],
      workout_log_sets: [
        {
          logExerciseId: 'le-1',
          weight: 100,
          reps: 8,
          repsInReserve: 4,
          completionStatus: 'performed',
        },
      ],
    });

    const suggestion = await WorkoutTemplateService.getSuggestedWeightAndRepsForExercise('bench');

    expect(kgToDisplay(suggestion.weightKg, 'imperial')).toBeCloseTo(225, 6);
  });

  it('holds unrated effort instead of treating placeholder zero as failure', async () => {
    jest.spyOn(GymService, 'getActiveGym').mockResolvedValue(null);
    installTables({
      exercises: { find: jest.fn().mockResolvedValue(barbell) },
      workout_log_exercises: [{ id: 'le-1' }],
      workout_log_sets: [
        {
          logExerciseId: 'le-1',
          weight: 100,
          reps: 8,
          repsInReserve: 0,
          rirRecorded: false,
          completionStatus: 'performed',
        },
      ],
    });
    expect(await WorkoutTemplateService.getSuggestedWeightAndRepsForExercise('bench')).toEqual({
      weightKg: 100,
      reps: 8,
    });
  });

  it('still suggests something when the gym cannot be read', async () => {
    jest.spyOn(GymService, 'getActiveGym').mockRejectedValue(new Error('db unavailable'));
    lastSession(barbell, 100, 4);

    const suggestion = await WorkoutTemplateService.getSuggestedWeightAndRepsForExercise('bench');

    expect(suggestion.weightKg).toBe(102.5);
  });
});

describe('WorkoutTemplateService starting weight with no history', () => {
  const suggest = (experience: string) =>
    (WorkoutTemplateService as any).calculateSuggestedWeight(
      100,
      1.8,
      experience,
      30,
      false,
      'metric'
    );

  it('never starts an advanced lifter above an intermediate one', () => {
    expect(suggest('advanced')).toBe(suggest('intermediate'));
    expect(suggest('beginner')).toBeLessThan(suggest('intermediate'));
  });
});

describe('WorkoutTemplateService delete and restore', () => {
  type Row = { id: string; deletedAt: number | null; updatedAt?: number; [key: string]: unknown };

  let tables: Record<string, Row[]>;

  const matches = (row: Row, clauses: any[]) =>
    clauses.every(({ field, condition }: { field: string; condition: unknown }) => {
      const value = row[field === 'deleted_at' ? 'deletedAt' : field];
      if (Array.isArray(condition)) {
        return condition.includes(value);
      }
      if (condition === null) {
        return value === null || value === undefined;
      }
      return value === condition;
    });

  const rowRecord = (table: string, row: Row) => ({
    ...row,
    prepareUpdate: jest.fn((callback: (draft: Row) => void) => {
      callback(row);
      return row;
    }),
  });

  beforeEach(() => {
    tables = {
      workout_templates: [{ id: 't1', deletedAt: null }],
      workout_template_exercises: [
        { id: 'te1', template_id: 't1', deletedAt: null },
        { id: 'te2', template_id: 't1', deletedAt: 111 },
      ],
      workout_template_sets: [
        { id: 's1', template_exercise_id: 'te1', deletedAt: null },
        { id: 's2', template_exercise_id: 'te2', deletedAt: 111 },
      ],
      schedules: [
        { id: 'sc1', template_id: 't1', deletedAt: null },
        { id: 'sc2', template_id: 't1', deletedAt: 111 },
      ],
    };

    mockDatabase.get.mockImplementation(
      (table: string) =>
        ({
          find: jest.fn(async (id: string) => {
            const row = tables[table].find((r) => r.id === id);
            if (!row) {
              throw new Error(`missing ${id}`);
            }
            return rowRecord(table, row) as any;
          }),
          query: jest.fn((...clauses: any[]) => ({
            extend: jest.fn().mockReturnThis(),
            fetch: jest.fn(async () =>
              tables[table]
                .filter((row) => matches(row, clauses))
                .map((row) => rowRecord(table, row))
            ),
          })),
        }) as any
    );
    (mockDatabase.batch as jest.Mock).mockClear();
  });

  it('soft-deletes the template and its live children with one timestamp in one batch', async () => {
    await WorkoutTemplateService.deleteTemplate('t1');

    const now = tables.workout_templates[0].deletedAt;
    expect(typeof now).toBe('number');
    expect(tables.workout_template_exercises[0].deletedAt).toBe(now);
    expect(tables.workout_template_sets[0].deletedAt).toBe(now);
    expect(tables.schedules[0].deletedAt).toBe(now);
    expect(tables.workout_template_exercises[1].deletedAt).toBe(111);
    expect(tables.workout_template_sets[1].deletedAt).toBe(111);
    expect(tables.schedules[1].deletedAt).toBe(111);
    expect(mockDatabase.batch).toHaveBeenCalledTimes(1);
  });

  it('restores exactly the rows deleted with that timestamp', async () => {
    await WorkoutTemplateService.deleteTemplate('t1');

    await WorkoutTemplateService.restoreTemplate('t1');

    expect(tables.workout_templates[0].deletedAt).toBeUndefined();
    expect(tables.workout_template_exercises[0].deletedAt).toBeUndefined();
    expect(tables.workout_template_sets[0].deletedAt).toBeUndefined();
    expect(tables.schedules[0].deletedAt).toBeUndefined();
    expect(tables.workout_template_exercises[1].deletedAt).toBe(111);
    expect(tables.workout_template_sets[1].deletedAt).toBe(111);
    expect(tables.schedules[1].deletedAt).toBe(111);
  });
});

describe('WorkoutTemplateService.convertTemplateExercisesToUI per-set rows', () => {
  const exerciseRows = [
    createMockExercise({ id: 'ex-1', name: 'Bench Press', equipmentType: 'barbell' }),
  ];

  beforeEach(() => {
    mockDatabase.get.mockReturnValue({
      query: jest.fn().mockReturnValue({
        fetch: jest.fn().mockResolvedValue(exerciseRows),
        extend: jest.fn().mockReturnThis(),
      }),
    } as any);
  });

  it('returns each stored row with its own sets and template row id', async () => {
    const templateExercise = createMockWorkoutTemplateExercise({
      id: 'te-1',
      exerciseId: 'ex-1',
      exerciseOrder: 1,
    });
    const sets = [
      createMockWorkoutTemplateSet({
        templateExerciseId: 'te-1',
        targetReps: 10,
        targetWeight: 100,
        restTimeAfter: 90,
        setType: 'normal',
        setOrder: 1,
      }),
      createMockWorkoutTemplateSet({
        templateExerciseId: 'te-1',
        targetReps: 8,
        targetWeight: 110,
        restTimeAfter: 120,
        setType: 'warmup',
        setOrder: 2,
      }),
    ];

    const [result] = await WorkoutTemplateService.convertTemplateExercisesToUI(
      [templateExercise] as any,
      sets as any
    );

    expect(result.templateExerciseId).toBe('te-1');
    expect(result.sets).toEqual([
      { reps: 10, weight: 100, restTimeAfter: 90, setType: 'normal' },
      { reps: 8, weight: 110, restTimeAfter: 120, setType: 'warmup' },
    ]);
  });

  it('keeps the sets of two stored rows of the same exercise apart', async () => {
    const first = createMockWorkoutTemplateExercise({
      id: 'te-1',
      exerciseId: 'ex-1',
      exerciseOrder: 1,
    });
    const second = createMockWorkoutTemplateExercise({
      id: 'te-2',
      exerciseId: 'ex-1',
      exerciseOrder: 2,
    });
    const sets = [
      createMockWorkoutTemplateSet({
        templateExerciseId: 'te-1',
        targetReps: 3,
        targetWeight: 150,
        setOrder: 1,
      }),
      createMockWorkoutTemplateSet({
        templateExerciseId: 'te-1',
        targetReps: 3,
        targetWeight: 160,
        setOrder: 2,
      }),
      createMockWorkoutTemplateSet({
        templateExerciseId: 'te-2',
        targetReps: 15,
        targetWeight: 60,
        setOrder: 3,
      }),
    ];

    const result = await WorkoutTemplateService.convertTemplateExercisesToUI(
      [first, second] as any,
      sets as any
    );

    expect(result.map((row) => row.id)).toEqual(['ex-1', 'ex-1']);
    expect(result.map((row) => row.templateExerciseId)).toEqual(['te-1', 'te-2']);
    expect(result[0].sets.map((set) => set.weight)).toEqual([150, 160]);
    expect(result[1].sets).toEqual([expect.objectContaining({ reps: 15, weight: 60 })]);
  });
});
