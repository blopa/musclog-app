import { Dumbbell, User } from 'lucide-react-native';
import type { SelectorOption } from 'platework/src/components/OptionsMultiSelector/utils';

import Exercise from '@/database/models/Exercise';
import Schedule, { type DayOfWeek } from '@/database/models/Schedule';
import type { ExerciseInWorkout } from '@/database/services/WorkoutTemplateService';
import { darkTheme as theme } from '@/theme';
import { WEEKDAY_NAMES } from '@/utils/weekdays';
import {
  applyExerciseSwap,
  createExerciseOption,
  type ExerciseMetadata,
  exercisesToWorkoutFormat,
  extractExerciseMetadata,
  formatExerciseDescription,
  formatTemplateRowMeta,
  formatWeightRange,
  getExerciseIconConfig,
  getWeekdayLabels,
  isBodyweightExercise,
  repeatSet,
  splitDurationLabel,
  summarizeExerciseSets,
  type TemplateSetDetail,
  transformExercisesToOptions,
  transformScheduleDays,
  updateMetadataWithGroupIds,
  validateWorkoutTitle,
} from '@/utils/workout';

const createMockExercise = (overrides: Partial<Exercise> = {}): Partial<Exercise> => ({
  id: 'ex-1',
  name: 'Push Up',
  equipmentType: 'bodyweight',
  ...overrides,
});

const createMockSchedule = (dayOfWeek: string): Partial<Schedule> => ({
  dayOfWeek: dayOfWeek as DayOfWeek,
});

const createMockExerciseInWorkout = (
  overrides: Partial<ExerciseInWorkout> = {}
): ExerciseInWorkout => ({
  id: 'ex-1',
  label: 'Push Up',
  description: '3 sets × 10 reps',
  icon: User,
  iconBgColor: theme.colors.background.tint,
  iconColor: theme.colors.text.secondary,
  groupId: 'group-1',
  sets: repeatSet(3, { reps: 10, weight: 0 }),
  isBodyweight: true,
  ...overrides,
});

const createMockSelectorOption = (
  overrides: Partial<SelectorOption<string>> = {}
): SelectorOption<string> => ({
  id: 'ex-1',
  label: 'Push Up',
  description: '3 sets × 10 reps',
  icon: User,
  iconBgColor: theme.colors.background.tint,
  iconColor: theme.colors.text.secondary,
  groupId: 'group-1',
  ...overrides,
});

const setOf = (overrides: Partial<TemplateSetDetail> = {}): TemplateSetDetail => ({
  reps: 10,
  weight: 0,
  restTimeAfter: 60,
  setType: 'normal',
  ...overrides,
});

const createMetadata = (overrides: Partial<ExerciseMetadata> = {}): ExerciseMetadata => ({
  exerciseId: 'ex-1',
  sets: [setOf()],
  isBodyweight: false,
  groupId: 'group-1',
  ...overrides,
});

jest.mock('lucide-react-native', () => ({
  User: jest.fn(() => 'User'),
  Dumbbell: jest.fn(() => 'Dumbbell'),
}));

describe('utils/workout', () => {
  describe('Day Mapping Utilities', () => {
    describe('getWeekdayLabels', () => {
      it('should return 7 elements', () => {
        expect(getWeekdayLabels()).toHaveLength(7);
      });

      it('should return correct values for the default en-US locale', () => {
        expect(getWeekdayLabels()).toEqual(['M', 'T', 'W', 'T', 'F', 'S', 'S']);
      });
    });
  });

  describe('Exercise UI Helpers', () => {
    describe('isBodyweightExercise', () => {
      it('should return true for bodyweight variations', () => {
        expect(isBodyweightExercise('bodyweight')).toBe(true);
        expect(isBodyweightExercise('Bodyweight')).toBe(true);
        expect(isBodyweightExercise('BODYWEIGHT')).toBe(true);
        expect(isBodyweightExercise('BoDyWeIgHt')).toBe(true);
      });

      it('should return true for two-word variations', () => {
        expect(isBodyweightExercise('body weight')).toBe(true);
        expect(isBodyweightExercise('Body Weight')).toBe(true);
        expect(isBodyweightExercise('BODY WEIGHT')).toBe(true);
      });

      it('should return true when bodyweight appears in context', () => {
        expect(isBodyweightExercise('Bodyweight Exercise')).toBe(true);
        expect(isBodyweightExercise('Some bodyweight equipment')).toBe(true);
      });

      it('should return false for non-bodyweight equipment', () => {
        expect(isBodyweightExercise('dumbbell')).toBe(false);
        expect(isBodyweightExercise('barbell')).toBe(false);
        expect(isBodyweightExercise('machine')).toBe(false);
        expect(isBodyweightExercise('cable')).toBe(false);
      });

      it('should return false for undefined', () => {
        expect(isBodyweightExercise(undefined)).toBe(false);
      });

      it('should return false for empty string', () => {
        expect(isBodyweightExercise('')).toBe(false);
      });
    });

    describe('getExerciseIconConfig', () => {
      it('should return User icon and correct colors for bodyweight exercises', () => {
        const config = getExerciseIconConfig(theme, true);
        expect(config.icon).toBe(User);
        expect(config.iconBgColor).toBe(theme.colors.background.tint);
        expect(config.iconColor).toBe(theme.colors.text.secondary);
      });

      it('should return Dumbbell icon and correct colors for non-bodyweight exercises', () => {
        const config = getExerciseIconConfig(theme, false);
        expect(config.icon).toBe(Dumbbell);
        expect(config.iconBgColor).toBe(theme.colors.tint.primary10);
        expect(config.iconColor).toBe(theme.colors.accent.primary);
      });

      it('should return correct icon types', () => {
        const bodyweightConfig = getExerciseIconConfig(theme, true);
        const nonBodyweightConfig = getExerciseIconConfig(theme, false);
        expect(bodyweightConfig.icon).toBe(User);
        expect(nonBodyweightConfig.icon).toBe(Dumbbell);
      });
    });

    describe('formatExerciseDescription', () => {
      it('should format normal values correctly', () => {
        expect(formatExerciseDescription(3, 10)).toBe('3 sets × 10 reps');
        expect(formatExerciseDescription(5, 20)).toBe('5 sets × 20 reps');
      });

      it('should format single values correctly', () => {
        expect(formatExerciseDescription(1, 1)).toBe('1 sets × 1 reps');
      });

      it('should format zero values correctly', () => {
        expect(formatExerciseDescription(0, 0)).toBe('0 sets × 0 reps');
      });

      it('should format decimal values correctly', () => {
        expect(formatExerciseDescription(3.5, 10.5)).toBe('3.5 sets × 10.5 reps');
      });

      it('should include weight for non-bodyweight exercises', () => {
        expect(formatExerciseDescription(3, 10, 60, false, 'metric', 'en-US')).toBe(
          '3 sets × 10 reps @ 60kg'
        );
        expect(formatExerciseDescription(4, 8, 22.5, false, 'metric', 'en-US')).toBe(
          '4 sets × 8 reps @ 22.5kg'
        );
      });

      it('should not include weight for bodyweight exercises', () => {
        expect(formatExerciseDescription(3, 10, 60, true)).toBe('3 sets × 10 reps');
        expect(formatExerciseDescription(4, 8, 0, false)).toBe('4 sets × 8 reps');
      });

      it('should not include weight when weight is undefined', () => {
        expect(formatExerciseDescription(3, 10, undefined, false)).toBe('3 sets × 10 reps');
      });
    });
  });

  describe('Exercise Option Creation', () => {
    const exerciseOf = (overrides: Partial<Exercise> = {}) =>
      createMockExercise(overrides) as Exercise;

    describe('createExerciseOption', () => {
      it('uses the row key as the option id, not the exercise id', () => {
        const option = createExerciseOption(theme, {
          key: 'row-a',
          exercise: exerciseOf(),
          metadata: createMetadata(),
        });

        expect(option.id).toBe('row-a');
        expect(option.label).toBe('Push Up');
      });

      it('keeps two rows of the same exercise apart', () => {
        const first = createExerciseOption(theme, {
          key: 'row-a',
          exercise: exerciseOf(),
          metadata: createMetadata({ sets: [setOf({ reps: 10 })] }),
        });
        const second = createExerciseOption(theme, {
          key: 'row-b',
          exercise: exerciseOf(),
          metadata: createMetadata({ sets: [setOf({ reps: 5 }), setOf({ reps: 5 })] }),
        });

        expect(first.id).not.toBe(second.id);
        expect(first.description).toBe('1 sets × 10 reps');
        expect(second.description).toBe('2 sets × 5 reps');
      });

      it('uses the bodyweight icon for a bodyweight equipment type', () => {
        const result = createExerciseOption(theme, {
          key: 'row-a',
          exercise: exerciseOf({ equipmentType: 'bodyweight' }),
          metadata: createMetadata(),
        });

        expect(result.icon).toBe(User);
      });

      it('uses the bodyweight icon when the metadata says bodyweight', () => {
        const result = createExerciseOption(theme, {
          key: 'row-a',
          exercise: exerciseOf({ equipmentType: 'dumbbell' }),
          metadata: createMetadata({ isBodyweight: true }),
        });

        expect(result.icon).toBe(User);
      });

      it('shows the load and the unit for a weighted exercise', () => {
        const result = createExerciseOption(theme, {
          key: 'row-a',
          exercise: exerciseOf({ equipmentType: 'dumbbell' }),
          metadata: createMetadata({
            isBodyweight: false,
            sets: [setOf({ reps: 10, weight: 60 }), setOf({ reps: 10, weight: 60 })],
          }),
          units: 'metric',
        });

        expect(result.icon).toBe(Dumbbell);
        expect(result.iconBgColor).toBe(theme.colors.tint.primary10);
        expect(result.iconColor).toBe(theme.colors.accent.primary);
        expect(result.trailingHighlight).toBe('60kg');
      });

      it('carries groupId and flags notes', () => {
        const withNotes = createExerciseOption(theme, {
          key: 'row-a',
          exercise: exerciseOf(),
          metadata: createMetadata({ groupId: 'group-2', notes: 'Pause at the bottom' }),
        });
        const withoutNotes = createExerciseOption(theme, {
          key: 'row-b',
          exercise: exerciseOf(),
          metadata: createMetadata({ groupId: undefined }),
        });

        expect(withNotes.groupId).toBe('group-2');
        expect(withNotes.hasNotes).toBe(true);
        expect(withoutNotes.groupId).toBeUndefined();
        expect(withoutNotes.hasNotes).toBe(false);
      });

      it('handles an empty exercise name', () => {
        const result = createExerciseOption(theme, {
          key: 'row-a',
          exercise: exerciseOf({ name: '' }),
          metadata: createMetadata(),
        });

        expect(result.label).toBe('');
      });
    });
  });

  describe('formatTemplateRowMeta', () => {
    it('shows one value when every set matches', () => {
      const result = formatTemplateRowMeta(
        {
          sets: [setOf({ reps: 8, weight: 80 }), setOf({ reps: 8, weight: 80 })],
          isBodyweight: false,
        },
        'metric'
      );

      expect(result.description).toBe('2 sets × 8 reps @');
      expect(result.trailingHighlight).toBe('80kg');
    });

    it('shows the rep and load ranges when sets differ', () => {
      const result = formatTemplateRowMeta(
        {
          sets: [
            setOf({ reps: 10, weight: 60 }),
            setOf({ reps: 8, weight: 70 }),
            setOf({ reps: 6, weight: 80 }),
          ],
          isBodyweight: false,
        },
        'metric'
      );

      expect(result.description).toBe('3 sets × 6–10 reps @');
      expect(result.trailingHighlight).toBe('60–80kg');
    });

    it('leaves zero loads out of the load range', () => {
      const result = formatTemplateRowMeta(
        {
          sets: [setOf({ reps: 10, weight: 0 }), setOf({ reps: 10, weight: 60 })],
          isBodyweight: false,
        },
        'metric'
      );

      expect(result.trailingHighlight).toBe('60kg');
    });

    it('shows no load for a bodyweight exercise', () => {
      const result = formatTemplateRowMeta(
        { sets: [setOf({ reps: 10, weight: 20 })], isBodyweight: true },
        'metric'
      );

      expect(result.trailingHighlight).toBeUndefined();
    });

    it('shows no load without a unit to show it in', () => {
      const result = formatTemplateRowMeta(
        { sets: [setOf({ reps: 10, weight: 60 })], isBodyweight: false },
        undefined
      );

      expect(result.trailingHighlight).toBeUndefined();
    });

    it('converts loads to pounds for an imperial account', () => {
      const result = formatTemplateRowMeta(
        { sets: [setOf({ reps: 10, weight: 100 })], isBodyweight: false },
        'imperial'
      );

      expect(result.trailingHighlight).toBe('220.5lbs');
    });

    it('describes a template with no sets without a load', () => {
      const result = formatTemplateRowMeta({ sets: [], isBodyweight: false }, 'metric');

      expect(result.description).toBeTruthy();
      expect(result.trailingHighlight).toBeUndefined();
    });

    it('uses the rep range from notes when all sets match the upper bound', () => {
      const result = formatTemplateRowMeta(
        {
          sets: [setOf({ reps: 12, weight: 60 }), setOf({ reps: 12, weight: 60 })],
          isBodyweight: false,
          notes: 'Target 8–12 reps • Pause',
        },
        'metric'
      );

      expect(result.description).toBe('2 sets × 8–12 reps @');
      expect(result.trailingHighlight).toBe('60kg');
    });
  });

  describe('summarizeExerciseSets', () => {
    it('returns zeros when sets are empty', () => {
      expect(summarizeExerciseSets([], 'Target 8–12 reps')).toEqual({
        setCount: 0,
        minReps: 0,
        maxReps: 0,
        minWeightKg: 0,
        maxWeightKg: 0,
      });
    });

    it('reads minReps from notes when the upper bound matches maxReps', () => {
      expect(
        summarizeExerciseSets(
          [setOf({ reps: 12, weight: 0 }), setOf({ reps: 12, weight: 50 })],
          'Target 8–12 reps'
        )
      ).toEqual({
        setCount: 2,
        minReps: 8,
        maxReps: 12,
        minWeightKg: 50,
        maxWeightKg: 50,
      });
    });
  });

  describe('formatWeightRange', () => {
    it('formats a single weight or range rounded to 1 decimal', () => {
      expect(formatWeightRange(60, 60, 'metric', 'en-US')).toBe('60');
      expect(formatWeightRange(60, 80, 'metric', 'en-US')).toBe('60–80');
      expect(formatWeightRange(100, 100, 'imperial', 'en-US')).toBe('220.5');
    });
  });

  describe('applyExerciseSwap', () => {
    it('updates bodyweight flag, zeroes set weights, and clears progression', () => {
      const current = {
        exerciseId: 'ex-1',
        isBodyweight: false,
        sets: [setOf({ reps: 8, weight: 80 }), setOf({ reps: 6, weight: 85 })],
        groupId: 'ss-1',
        progression: { type: 'linear' as const },
      };

      expect(applyExerciseSwap(current, 'bodyweight')).toEqual({
        exerciseId: 'ex-1',
        isBodyweight: true,
        sets: [setOf({ reps: 8, weight: 0 }), setOf({ reps: 6, weight: 0 })],
        groupId: 'ss-1',
        progression: null,
      });
    });
  });

  describe('Exercise Metadata Management', () => {
    describe('extractExerciseMetadata', () => {
      it('keeps the set list as given, including per-set differences', () => {
        const details = [
          setOf({ reps: 10, weight: 60, restTimeAfter: 90, setType: 'normal' }),
          setOf({ reps: 6, weight: 80, restTimeAfter: 120, setType: 'warmup' }),
        ];
        const exercise = createMockExerciseInWorkout({
          sets: details,
          templateExerciseId: 'te-9',
          groupId: 'group-123',
        });

        const result = extractExerciseMetadata(exercise);

        expect(result.sets).toEqual(details);
        expect(result.templateExerciseId).toBe('te-9');
        expect(result.exerciseId).toBe('ex-1');
        expect(result.groupId).toBe('group-123');
      });

      it('leaves the template row id unset when the exercise has none', () => {
        const result = extractExerciseMetadata(
          createMockExerciseInWorkout({ templateExerciseId: undefined })
        );

        expect(result.templateExerciseId).toBeUndefined();
      });
    });

    describe('updateMetadataWithGroupIds', () => {
      it('updates the group of an existing row and keeps its sets', () => {
        const sets = [setOf({ reps: 5, weight: 100 })];
        const currentMetadata = new Map<string, ExerciseMetadata>([
          ['row-a', createMetadata({ sets, isBodyweight: false, groupId: 'group-1' })],
        ]);

        const result = updateMetadataWithGroupIds(currentMetadata, [
          createMockSelectorOption({ id: 'row-a', groupId: 'group-2' }),
        ]);

        expect(result.get('row-a')).toEqual(
          expect.objectContaining({ groupId: 'group-2', sets, isBodyweight: false })
        );
      });

      it('does not invent metadata for a row it has never seen', () => {
        const result = updateMetadataWithGroupIds(new Map(), [
          createMockSelectorOption({ id: 'row-a', groupId: 'group-1' }),
        ]);

        expect(result.size).toBe(0);
      });

      it('keeps two rows of one exercise separate', () => {
        const currentMetadata = new Map<string, ExerciseMetadata>([
          ['row-a', createMetadata({ sets: [setOf({ reps: 10 })] })],
          ['row-b', createMetadata({ sets: [setOf({ reps: 3 }), setOf({ reps: 3 })] })],
        ]);

        const result = updateMetadataWithGroupIds(currentMetadata, [
          createMockSelectorOption({ id: 'row-a', groupId: 'group-1' }),
          createMockSelectorOption({ id: 'row-b', groupId: 'group-1' }),
        ]);

        expect(result.get('row-a')?.sets).toHaveLength(1);
        expect(result.get('row-b')?.sets).toHaveLength(2);
      });
    });

    describe('exercisesToWorkoutFormat', () => {
      it('writes the full set list as sets', () => {
        const sets = [
          setOf({ reps: 12, weight: 50, restTimeAfter: 60, setType: 'warmup' }),
          setOf({ reps: 10, weight: 60, restTimeAfter: 120, setType: 'normal' }),
        ];
        const exercises = [createMockSelectorOption({ id: 'row-a', groupId: 'group-1' })];
        const metadata = new Map<string, ExerciseMetadata>([
          ['row-a', createMetadata({ sets, templateExerciseId: 'te-1' })],
        ]);

        const [result] = exercisesToWorkoutFormat(exercises, metadata);

        expect(result).toMatchObject({
          id: 'ex-1',
          templateExerciseId: 'te-1',
          sets,
        });
      });

      it('keeps the same exercise twice as two entries with their own sets', () => {
        const exercises = [
          createMockSelectorOption({ id: 'row-a' }),
          createMockSelectorOption({ id: 'row-b' }),
        ];
        const heavy = [setOf({ reps: 3, weight: 140 }), setOf({ reps: 3, weight: 150 })];
        const light = [setOf({ reps: 15, weight: 60 })];
        const metadata = new Map<string, ExerciseMetadata>([
          ['row-a', createMetadata({ sets: heavy, templateExerciseId: 'te-heavy' })],
          ['row-b', createMetadata({ sets: light, templateExerciseId: 'te-light' })],
        ]);

        const result = exercisesToWorkoutFormat(exercises, metadata);

        expect(result).toHaveLength(2);
        expect(result.map((entry) => entry.id)).toEqual(['ex-1', 'ex-1']);
        expect(result[0]).toMatchObject({ templateExerciseId: 'te-heavy', sets: heavy });
        expect(result[1]).toMatchObject({ templateExerciseId: 'te-light', sets: light });
      });

      it('takes the option group over the metadata group', () => {
        const exercises = [createMockSelectorOption({ id: 'row-a', groupId: 'group-option' })];
        const metadata = new Map<string, ExerciseMetadata>([
          ['row-a', createMetadata({ groupId: 'group-metadata' })],
        ]);

        expect(exercisesToWorkoutFormat(exercises, metadata)[0].groupId).toBe('group-option');
      });

      it('falls back to the metadata group when the option has none', () => {
        const exercises = [createMockSelectorOption({ id: 'row-a', groupId: undefined })];
        const metadata = new Map<string, ExerciseMetadata>([
          ['row-a', createMetadata({ groupId: 'group-metadata' })],
        ]);

        expect(exercisesToWorkoutFormat(exercises, metadata)[0].groupId).toBe('group-metadata');
      });

      it('skips a row that has no metadata', () => {
        const exercises = [createMockSelectorOption({ id: 'row-a' })];

        expect(exercisesToWorkoutFormat(exercises, new Map())).toEqual([]);
      });
    });
  });

  describe('Template Data Transformation', () => {
    describe('transformExercisesToOptions', () => {
      it('uses each row key as its option id and builds the row meta from its sets', () => {
        const [option] = transformExercisesToOptions(
          [
            {
              key: 'row-a',
              exercise: createMockExerciseInWorkout({
                label: 'Bench Press',
                isBodyweight: false,
                sets: [setOf({ reps: 8, weight: 60 }), setOf({ reps: 6, weight: 70 })],
                groupId: 'group-1',
              }),
            },
          ],
          'metric'
        );

        expect(option).toMatchObject({
          id: 'row-a',
          label: 'Bench Press',
          description: '2 sets × 6–8 reps @',
          trailingHighlight: '60–70kg',
          groupId: 'group-1',
          icon: User,
          iconBgColor: theme.colors.background.tint,
          iconColor: theme.colors.text.secondary,
        });
      });

      it('gives two rows of one exercise distinct ids', () => {
        const options = transformExercisesToOptions(
          [
            { key: 'row-a', exercise: createMockExerciseInWorkout() },
            { key: 'row-b', exercise: createMockExerciseInWorkout() },
          ],
          'metric'
        );

        expect(options.map((option) => option.id)).toEqual(['row-a', 'row-b']);
      });

      it('flags notes with hasNotes and keeps the description plain text', () => {
        const [withNotes, withoutNotes] = transformExercisesToOptions(
          [
            { key: 'a', exercise: createMockExerciseInWorkout({ notes: 'Slow negatives' }) },
            { key: 'b', exercise: createMockExerciseInWorkout({ notes: undefined }) },
          ],
          'metric'
        );

        expect(withNotes.hasNotes).toBe(true);
        expect(withoutNotes.hasNotes).toBe(false);
        expect(withNotes.description).toBe(withoutNotes.description);
        expect(withNotes.description).not.toMatch(/\p{Extended_Pictographic}/u);
      });

      it('should return empty array for empty input', () => {
        expect(transformExercisesToOptions([], 'metric')).toEqual([]);
      });

      it('should exclude metadata fields', () => {
        const [option] = transformExercisesToOptions(
          [{ key: 'a', exercise: createMockExerciseInWorkout() }],
          'metric'
        );

        expect(option).not.toHaveProperty('sets');
        expect(option).not.toHaveProperty('reps');
        expect(option).not.toHaveProperty('weight');
        expect(option).not.toHaveProperty('isBodyweight');
        expect(option).not.toHaveProperty('setDetails');
      });
    });

    describe('transformScheduleDays', () => {
      it('should transform valid schedule to indices', () => {
        const schedule: Partial<Schedule>[] = [
          createMockSchedule('Monday'),
          createMockSchedule('Wednesday'),
          createMockSchedule('Friday'),
        ];

        const result = transformScheduleDays(schedule as Schedule[]);
        expect(result).toEqual([0, 2, 4]);
      });

      it('should transform all 7 days', () => {
        const schedule: Partial<Schedule>[] = WEEKDAY_NAMES.map((day) => createMockSchedule(day));

        const result = transformScheduleDays(schedule as Schedule[]);
        expect(result).toEqual([0, 1, 2, 3, 4, 5, 6]);
      });

      it('should return empty array for empty schedule', () => {
        const result = transformScheduleDays([]);
        expect(result).toEqual([]);
      });

      it('should filter out invalid day names', () => {
        const schedule: Partial<Schedule>[] = [
          createMockSchedule('Monday'),
          createMockSchedule('InvalidDay'),
          createMockSchedule('Friday'),
        ];

        const result = transformScheduleDays(schedule as Schedule[]);
        expect(result).toEqual([0, 4]);
      });

      it('should handle mixed valid and invalid day names', () => {
        const schedule: Partial<Schedule>[] = [
          createMockSchedule('Monday'),
          createMockSchedule('NotADay'),
          createMockSchedule('Wednesday'),
          createMockSchedule(''),
          createMockSchedule('Sunday'),
        ];

        const result = transformScheduleDays(schedule as Schedule[]);
        expect(result).toEqual([0, 2, 6]);
      });
    });
  });

  describe('Validation Utilities', () => {
    describe('validateWorkoutTitle', () => {
      it('should return valid for normal title', () => {
        const result = validateWorkoutTitle('My Workout');
        expect(result).toEqual({ valid: true });
      });

      it('should return valid for title with spaces', () => {
        const result = validateWorkoutTitle('  My Workout  ');
        expect(result).toEqual({ valid: true });
      });

      it('should return invalid for empty string', () => {
        const result = validateWorkoutTitle('');
        expect(result).toEqual({ valid: false, error: 'titleRequired' });
      });

      it('should return invalid for whitespace only', () => {
        const result = validateWorkoutTitle('   ');
        expect(result).toEqual({ valid: false, error: 'titleRequired' });
      });

      it('should return invalid for newline and whitespace', () => {
        const result = validateWorkoutTitle('\n\t  \n');
        expect(result).toEqual({ valid: false, error: 'titleRequired' });
      });

      it('should return valid for single character', () => {
        const result = validateWorkoutTitle('A');
        expect(result).toEqual({ valid: true });
      });

      it('should return valid for long title', () => {
        const longTitle = 'A'.repeat(1000);
        const result = validateWorkoutTitle(longTitle);
        expect(result).toEqual({ valid: true });
      });

      it('should return valid for special characters', () => {
        const result = validateWorkoutTitle('Workout #1 @Gym!');
        expect(result).toEqual({ valid: true });
      });

      it('should return valid for unicode characters', () => {
        const result = validateWorkoutTitle('Workout 🏋️');
        expect(result).toEqual({ valid: true });
      });
    });
  });
});

describe('splitDurationLabel', () => {
  it('splits a duration into its number and unit in any language', () => {
    expect(splitDurationLabel('0 min')).toEqual({ value: '0', suffix: 'min' });
    expect(splitDurationLabel('45 мин')).toEqual({ value: '45', suffix: 'мин' });
  });

  it('keeps an hours:minutes label whole', () => {
    expect(splitDurationLabel('1:03')).toEqual({ value: '1:03' });
  });
});
