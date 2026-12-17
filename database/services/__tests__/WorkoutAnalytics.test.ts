import './workoutAnalyticsMocks';

import { WorkoutAnalytics } from '@/database/services/WorkoutAnalytics';
import { calculate1RM, calculateEstimated1RMForSet } from '@/utils/workoutCalculator';
import { createMockExercise } from './helpers';
import {
  mockDatabase,
  BODY_WEIGHT_KG,
  vol,
  buildFixture,
  installFixture,
} from './workoutAnalyticsFixture';

describe('WorkoutAnalytics', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    installFixture({});
  });

  describe('calculate1RM (Epley)', () => {
    it('should calculate correctly using Epley formula', () => {
      const result = calculate1RM(100, 10, 'Epley', 0);
      expect(result).toBeCloseTo(133.33, 2);
    });

    it('should return weight when reps is 0 (Epley: 1 + 0/30)', () => {
      const result = calculate1RM(100, 0, 'Epley', 0);
      expect(result).toBeCloseTo(100, 2);
    });

    it('should handle various weight/reps combinations', () => {
      expect(calculate1RM(50, 5, 'Epley', 0)).toBeCloseTo(58.33, 2);
      expect(calculate1RM(200, 1, 'Epley', 0)).toBeCloseTo(206.67, 2);
      expect(calculate1RM(80, 12, 'Epley', 0)).toBeCloseTo(112, 2);
    });
  });

  describe('detectPersonalRecords', () => {
    const benchPress = createMockExercise({ id: 'ex-1', name: 'Bench Press' });

    it('should detect volume PR when current > historical best', async () => {
      const fixture = buildFixture({
        exercises: [benchPress],
        sets: [
          { exerciseId: 'ex-1', workoutLogId: 'workout-1', weight: 120, reps: 8 },
          { exerciseId: 'ex-1', workoutLogId: 'workout-2', weight: 125, reps: 5 },
          { exerciseId: 'ex-1', workoutLogId: 'workout-2', weight: 110, reps: 9 },
        ],
        workouts: [
          { id: 'workout-1', startedAt: Date.now() },
          { id: 'workout-2', startedAt: Date.now() - 1000, completedAt: Date.now() - 500 },
        ],
      });
      installFixture(fixture);

      const records = await WorkoutAnalytics.detectPersonalRecords(fixture.workout_logs[0] as any);

      expect(records).toHaveLength(1);
      expect(records[0].type).toBe('volume');
      expect(records[0].newRecord.volume).toBe(vol(120, 8));
      expect(records[0].previousBest.volume).toBe(vol(125, 5));
    });

    it('should detect weight PR when current weight > historical max', async () => {
      const fixture = buildFixture({
        exercises: [benchPress],
        sets: [
          { exerciseId: 'ex-1', workoutLogId: 'workout-1', weight: 120, reps: 5 },
          { exerciseId: 'ex-1', workoutLogId: 'workout-2', weight: 100, reps: 10 },
          { exerciseId: 'ex-1', workoutLogId: 'workout-3', weight: 110, reps: 8 },
        ],
        workouts: [
          { id: 'workout-1', startedAt: Date.now() },
          { id: 'workout-2', startedAt: Date.now() - 2000, completedAt: Date.now() - 1500 },
          { id: 'workout-3', startedAt: Date.now() - 1000, completedAt: Date.now() - 500 },
        ],
      });
      installFixture(fixture);

      const records = await WorkoutAnalytics.detectPersonalRecords(fixture.workout_logs[0] as any);

      const weightPR = records.find((r) => r.type === 'weight');
      expect(weightPR).toBeDefined();
      expect(weightPR?.newRecord.weight).toBe(120);
      expect(weightPR?.previousBest.weight).toBe(110);
    });

    it('should detect reps PR when current reps > historical max', async () => {
      const fixture = buildFixture({
        exercises: [benchPress],
        sets: [
          { exerciseId: 'ex-1', workoutLogId: 'workout-1', weight: 100, reps: 15 },
          { exerciseId: 'ex-1', workoutLogId: 'workout-2', weight: 100, reps: 12 },
        ],
        workouts: [
          { id: 'workout-1', startedAt: Date.now() },
          { id: 'workout-2', startedAt: Date.now() - 1000, completedAt: Date.now() - 500 },
        ],
      });
      installFixture(fixture);

      const records = await WorkoutAnalytics.detectPersonalRecords(fixture.workout_logs[0] as any);

      const repsPR = records.find((r) => r.type === 'reps');
      expect(repsPR).toBeDefined();
      expect(repsPR?.newRecord.reps).toBe(15);
      expect(repsPR?.previousBest.reps).toBe(12);
    });

    it('should return PR for first-time exercise (no historical data)', async () => {
      const fixture = buildFixture({
        exercises: [benchPress],
        sets: [{ exerciseId: 'ex-1', workoutLogId: 'workout-1', weight: 100, reps: 10 }],
        workouts: [{ id: 'workout-1', startedAt: Date.now() }],
      });
      installFixture(fixture);

      const records = await WorkoutAnalytics.detectPersonalRecords(fixture.workout_logs[0] as any);

      expect(records).toHaveLength(1);
      expect(records[0].type).toBe('volume');
      expect(records[0].previousBest.volume).toBe(0);
      expect(records[0].newRecord.volume).toBe(vol(100, 10));
    });

    it('should handle multiple PR types in single workout', async () => {
      const fixture = buildFixture({
        exercises: [benchPress],
        sets: [
          { exerciseId: 'ex-1', workoutLogId: 'workout-1', weight: 120, reps: 15 },
          { exerciseId: 'ex-1', workoutLogId: 'workout-2', weight: 100, reps: 10 },
        ],
        workouts: [
          { id: 'workout-1', startedAt: Date.now() },
          { id: 'workout-2', startedAt: Date.now() - 1000, completedAt: Date.now() - 500 },
        ],
      });
      installFixture(fixture);

      const records = await WorkoutAnalytics.detectPersonalRecords(fixture.workout_logs[0] as any);

      expect(records.length).toBeGreaterThan(1);
      const types = records.map((r) => r.type);
      expect(types).toContain('volume');
      expect(types).toContain('weight');
      expect(types).toContain('reps');
    });

    it('should skip deleted sets and incomplete workouts', async () => {
      const fixture = buildFixture({
        exercises: [benchPress],
        sets: [
          { exerciseId: 'ex-1', workoutLogId: 'workout-1', weight: 100, reps: 10 },
          { deleted: true, exerciseId: 'ex-1', workoutLogId: 'workout-2', weight: 90, reps: 10 },
          { exerciseId: 'ex-1', workoutLogId: 'workout-3', weight: 95, reps: 10 },
        ],
        workouts: [
          { id: 'workout-1', startedAt: Date.now() },
          { id: 'workout-2', startedAt: Date.now() - 2000, completedAt: Date.now() - 1500 },
          { completedAt: null, id: 'workout-3', startedAt: Date.now() - 1000 },
        ],
      });
      installFixture(fixture);

      const records = await WorkoutAnalytics.detectPersonalRecords(fixture.workout_logs[0] as any);

      expect(records).toHaveLength(1);
      expect(records[0].previousBest.volume).toBe(0);
      expect(records[0].type).toBe('volume');
    });

    it('should handle exercise not found gracefully', async () => {
      const fixture = buildFixture({
        sets: [{ exerciseId: 'ex-1', workoutLogId: 'workout-1', weight: 100, reps: 10 }],
        workouts: [{ id: 'workout-1', startedAt: Date.now() }],
      });
      installFixture(fixture);

      const records = await WorkoutAnalytics.detectPersonalRecords(fixture.workout_logs[0] as any);

      expect(records).toHaveLength(0);
    });

    it('should get exercise name correctly', async () => {
      const fixture = buildFixture({
        exercises: [benchPress],
        sets: [{ exerciseId: 'ex-1', workoutLogId: 'workout-1', weight: 100, reps: 10 }],
        workouts: [{ id: 'workout-1', startedAt: Date.now() }],
      });
      installFixture(fixture);

      const records = await WorkoutAnalytics.detectPersonalRecords(fixture.workout_logs[0] as any);

      expect(records[0].exerciseName).toBe('Bench Press');
    });

    it('should handle reduce comparison when currentVolume <= bestVolume', async () => {
      const fixture = buildFixture({
        exercises: [benchPress],
        sets: [
          { exerciseId: 'ex-1', workoutLogId: 'workout-1', weight: 100, reps: 10 },
          { exerciseId: 'ex-1', workoutLogId: 'workout-1', weight: 90, reps: 9 },
        ],
        workouts: [{ id: 'workout-1', startedAt: Date.now() }],
      });
      installFixture(fixture);

      const records = await WorkoutAnalytics.detectPersonalRecords(fixture.workout_logs[0] as any);

      expect(records.length).toBeGreaterThan(0);
      expect(records[0].newRecord.volume).toBe(vol(100, 10));
    });

    it('should handle reduce comparison when currentVolume <= bestVolume (reverse order)', async () => {
      const fixture = buildFixture({
        exercises: [benchPress],
        sets: [
          { exerciseId: 'ex-1', workoutLogId: 'workout-1', weight: 90, reps: 9 },
          { exerciseId: 'ex-1', workoutLogId: 'workout-1', weight: 100, reps: 10 },
          { exerciseId: 'ex-1', workoutLogId: 'workout-1', weight: 80, reps: 8 },
        ],
        workouts: [{ id: 'workout-1', startedAt: Date.now() }],
      });
      installFixture(fixture);

      const records = await WorkoutAnalytics.detectPersonalRecords(fixture.workout_logs[0] as any);

      expect(records.length).toBeGreaterThan(0);
      expect(records[0].newRecord.volume).toBe(vol(100, 10));
    });

    it('should handle reduce comparison for historical sets when currentVolume <= bestVolume', async () => {
      const fixture = buildFixture({
        exercises: [benchPress],
        sets: [
          { exerciseId: 'ex-1', workoutLogId: 'workout-1', weight: 100, reps: 10 },
          { exerciseId: 'ex-1', workoutLogId: 'workout-2', weight: 90, reps: 9 },
          { exerciseId: 'ex-1', workoutLogId: 'workout-3', weight: 100, reps: 9 },
          { exerciseId: 'ex-1', workoutLogId: 'workout-4', weight: 80, reps: 8 },
        ],
        workouts: [
          { id: 'workout-1', startedAt: Date.now() },
          { id: 'workout-2', startedAt: Date.now() - 3000, completedAt: Date.now() - 2500 },
          { id: 'workout-3', startedAt: Date.now() - 2000, completedAt: Date.now() - 1500 },
          { id: 'workout-4', startedAt: Date.now() - 1000, completedAt: Date.now() - 500 },
        ],
      });
      installFixture(fixture);

      const records = await WorkoutAnalytics.detectPersonalRecords(fixture.workout_logs[0] as any);

      expect(records.length).toBeGreaterThan(0);
      const volumePR = records.find((r) => r.type === 'volume');
      expect(volumePR).toBeDefined();
      expect(volumePR?.previousBest.volume).toBe(vol(100, 9));
    });

    it('should skip exercises when workout or exercise not found', async () => {
      const fixture = buildFixture({
        sets: [
          { exerciseId: 'ex-1', workoutLogId: 'workout-1', weight: 100, reps: 10 },
          { exerciseId: 'ex-1', workoutLogId: 'workout-2', weight: 90, reps: 10 },
        ],
        workouts: [
          { id: 'workout-1', startedAt: Date.now() },
          { id: 'workout-2', startedAt: Date.now() - 1000, completedAt: Date.now() - 500 },
        ],
      });
      installFixture(fixture);

      const records = await WorkoutAnalytics.detectPersonalRecords(fixture.workout_logs[0] as any);

      expect(records).toHaveLength(0);
    });

    it('detects weight PR from maxWeightSet even when a lighter set has higher volume', async () => {
      const fixture = buildFixture({
        exercises: [benchPress],
        sets: [
          { exerciseId: 'ex-1', workoutLogId: 'workout-1', weight: 100, reps: 10 },
          { exerciseId: 'ex-1', workoutLogId: 'workout-1', weight: 120, reps: 1 },
          { exerciseId: 'ex-1', workoutLogId: 'workout-2', weight: 110, reps: 10 },
        ],
        workouts: [
          { id: 'workout-1', startedAt: Date.now() },
          { id: 'workout-2', startedAt: Date.now() - 1000, completedAt: Date.now() - 500 },
        ],
      });
      installFixture(fixture);

      const records = await WorkoutAnalytics.detectPersonalRecords(fixture.workout_logs[0] as any);

      const weightPR = records.find((r) => r.type === 'weight');
      expect(weightPR).toBeDefined();
      expect(weightPR?.newRecord.weight).toBe(120);
      expect(weightPR?.previousBest.weight).toBe(110);
    });

    it('detects reps PR from maxRepsSet even when a heavier set has higher volume', async () => {
      const fixture = buildFixture({
        exercises: [benchPress],
        sets: [
          { exerciseId: 'ex-1', workoutLogId: 'workout-1', weight: 100, reps: 10 },
          { exerciseId: 'ex-1', workoutLogId: 'workout-1', weight: 60, reps: 15 },
          { exerciseId: 'ex-1', workoutLogId: 'workout-2', weight: 100, reps: 12 },
        ],
        workouts: [
          { id: 'workout-1', startedAt: Date.now() },
          { id: 'workout-2', startedAt: Date.now() - 1000, completedAt: Date.now() - 500 },
        ],
      });
      installFixture(fixture);

      const records = await WorkoutAnalytics.detectPersonalRecords(fixture.workout_logs[0] as any);

      const repsPR = records.find((r) => r.type === 'reps');
      expect(repsPR).toBeDefined();
      expect(repsPR?.newRecord.reps).toBe(15);
      expect(repsPR?.previousBest.reps).toBe(12);
    });

    it('ignores soft-deleted historical workout logs when detecting PRs', async () => {
      const fixture = buildFixture({
        exercises: [benchPress],
        sets: [
          { exerciseId: 'ex-1', workoutLogId: 'workout-1', weight: 100, reps: 10 },
          { exerciseId: 'ex-1', workoutLogId: 'workout-2', weight: 150, reps: 10 },
        ],
        workouts: [
          { id: 'workout-1', startedAt: Date.now() },
          { id: 'workout-2', startedAt: Date.now() - 1000, completedAt: Date.now() - 500 },
        ],
      });
      fixture.workout_logs[1]._raw.deleted_at = Date.now() - 100;
      installFixture(fixture);

      const records = await WorkoutAnalytics.detectPersonalRecords(fixture.workout_logs[0] as any);

      expect(records).toHaveLength(1);
      expect(records[0].type).toBe('volume');
      expect(records[0].previousBest.volume).toBe(0);
    });

    it('chunks large historical queries into <=300 ids per statement', async () => {
      const sets = [{ exerciseId: 'ex-1', workoutLogId: 'workout-current', weight: 200, reps: 10 }];
      const workouts: any[] = [{ id: 'workout-current', startedAt: 1_000_000 }];
      for (let i = 0; i < 350; i++) {
        const wId = `hist-${i}`;
        sets.push({ exerciseId: 'ex-1', workoutLogId: wId, weight: 80, reps: 5 });
        workouts.push({ id: wId, startedAt: 1000 + i, completedAt: 1500 + i });
      }
      const fixture = buildFixture({ exercises: [benchPress], sets, workouts });
      installFixture(fixture);

      const records = await WorkoutAnalytics.detectPersonalRecords(fixture.workout_logs[0] as any);

      expect(records.some((r) => r.type === 'weight')).toBe(true);
      const oneOfCalls = (require('@nozbe/watermelondb').Q.oneOf as jest.Mock).mock.calls;
      expect(oneOfCalls.every((call) => call[0].length <= 300)).toBe(true);
    });
  });

  describe('warm-up sets', () => {
    const benchPress = createMockExercise({ id: 'ex-1', name: 'Bench Press' });

    it('does not let a heavy-looking warm-up produce a personal record', async () => {
      const fixture = buildFixture({
        exercises: [benchPress],
        sets: [
          {
            exerciseId: 'ex-1',
            workoutLogId: 'workout-1',
            weight: 140,
            reps: 1,
            setType: 'warmup',
          },
          { exerciseId: 'ex-1', workoutLogId: 'workout-1', weight: 100, reps: 5 },
          { exerciseId: 'ex-1', workoutLogId: 'workout-2', weight: 110, reps: 5 },
        ],
        workouts: [
          { id: 'workout-1', startedAt: Date.now() },
          { id: 'workout-2', startedAt: Date.now() - 1000, completedAt: Date.now() - 500 },
        ],
      });
      installFixture(fixture);

      const records = await WorkoutAnalytics.detectPersonalRecords(fixture.workout_logs[0] as any);

      expect(records.find((r) => r.type === 'weight')).toBeUndefined();
    });

    it('still detects a real PR when the same session also contains warm-ups', async () => {
      const fixture = buildFixture({
        exercises: [benchPress],
        sets: [
          { exerciseId: 'ex-1', workoutLogId: 'workout-1', weight: 40, reps: 8, setType: 'warmup' },
          { exerciseId: 'ex-1', workoutLogId: 'workout-1', weight: 120, reps: 5 },
          { exerciseId: 'ex-1', workoutLogId: 'workout-2', weight: 100, reps: 5 },
        ],
        workouts: [
          { id: 'workout-1', startedAt: Date.now() },
          { id: 'workout-2', startedAt: Date.now() - 1000, completedAt: Date.now() - 500 },
        ],
      });
      installFixture(fixture);

      const records = await WorkoutAnalytics.detectPersonalRecords(fixture.workout_logs[0] as any);

      expect(records.find((r) => r.type === 'weight')?.newRecord.weight).toBe(120);
    });

    it("keeps a warm-up out of an exercise's estimated 1RM trend", async () => {
      const fixture = buildFixture({
        exercises: [benchPress],
        sets: [
          {
            exerciseId: 'ex-1',
            workoutLogId: 'workout-1',
            weight: 200,
            reps: 1,
            setType: 'warmup',
          },
          { exerciseId: 'ex-1', workoutLogId: 'workout-1', weight: 100, reps: 10 },
        ],
        workouts: [
          { id: 'workout-1', startedAt: Date.now() - 1000, completedAt: Date.now() - 500 },
        ],
      });
      installFixture(fixture);

      const result = await WorkoutAnalytics.getProgressiveOverloadData('ex-1');

      expect(result).toHaveLength(1);
      expect(result[0].weight).toBe(100);
    });

    it('does not count a session that only warmed up as a session the exercise was trained', async () => {
      const fixture = buildFixture({
        exercises: [benchPress],
        sets: [
          { exerciseId: 'ex-1', workoutLogId: 'workout-1', weight: 40, reps: 8, setType: 'warmup' },
        ],
        workouts: [
          { id: 'workout-1', startedAt: Date.now() - 1000, completedAt: Date.now() - 500 },
        ],
      });
      installFixture(fixture);

      const frequency = await WorkoutAnalytics.getAverageFrequencyPerWeek('ex-1');

      expect(frequency.value).toBe(0);
    });
  });

  describe('getProgressiveOverloadData', () => {
    const benchPress = createMockExercise({ id: 'ex-1', name: 'Bench Press' });

    it('should return data points for completed workouts only', async () => {
      const fixture = buildFixture({
        exercises: [benchPress],
        sets: [
          { exerciseId: 'ex-1', workoutLogId: 'workout-1', weight: 100, reps: 10 },
          { exerciseId: 'ex-1', workoutLogId: 'workout-2', weight: 105, reps: 10 },
          { exerciseId: 'ex-1', workoutLogId: 'workout-3', weight: 200, reps: 10 },
        ],
        workouts: [
          { id: 'workout-1', startedAt: Date.now() - 2000, completedAt: Date.now() - 1500 },
          { id: 'workout-2', startedAt: Date.now() - 1000, completedAt: Date.now() - 500 },
          { completedAt: null, id: 'workout-3', startedAt: Date.now() - 100 },
        ],
      });
      installFixture(fixture);

      const result = await WorkoutAnalytics.getProgressiveOverloadData('ex-1');

      expect(result).toHaveLength(2);
      expect(result[0].weight).toBe(100);
      expect(result[1].weight).toBe(105);
    });

    it('should filter by timeframe when provided', async () => {
      const fixture = buildFixture({
        exercises: [benchPress],
        sets: [
          { exerciseId: 'ex-1', workoutLogId: 'workout-1', weight: 100, reps: 10 },
          { exerciseId: 'ex-1', workoutLogId: 'workout-0', weight: 80, reps: 10 },
        ],
        workouts: [
          { id: 'workout-1', startedAt: Date.now() - 1000, completedAt: Date.now() - 500 },
          { id: 'workout-0', startedAt: Date.now() - 10_000, completedAt: Date.now() - 9500 },
        ],
      });
      installFixture(fixture);

      const result = await WorkoutAnalytics.getProgressiveOverloadData('ex-1', {
        endDate: Date.now(),
        startDate: Date.now() - 2000,
      });

      expect(result).toHaveLength(1);
      expect(result[0].weight).toBe(100);
    });

    it('should group sets by workout and get best set per workout', async () => {
      const fixture = buildFixture({
        exercises: [benchPress],
        sets: [
          { exerciseId: 'ex-1', workoutLogId: 'workout-1', weight: 100, reps: 8 },
          { exerciseId: 'ex-1', workoutLogId: 'workout-1', weight: 100, reps: 10 },
        ],
        workouts: [
          { id: 'workout-1', startedAt: Date.now() - 1000, completedAt: Date.now() - 500 },
        ],
      });
      installFixture(fixture);

      const result = await WorkoutAnalytics.getProgressiveOverloadData('ex-1');

      expect(result).toHaveLength(1);
      expect(result[0].reps).toBe(10);
    });

    it('should calculate volume and estimated1RM for each point', async () => {
      const fixture = buildFixture({
        exercises: [benchPress],
        sets: [{ exerciseId: 'ex-1', workoutLogId: 'workout-1', weight: 100, reps: 10 }],
        workouts: [
          { id: 'workout-1', startedAt: Date.now() - 1000, completedAt: Date.now() - 500 },
        ],
      });
      installFixture(fixture);

      const result = await WorkoutAnalytics.getProgressiveOverloadData('ex-1');

      expect(result[0].volume).toBe(vol(100, 10));
      expect(result[0].estimated1RM).toBeCloseTo(
        calculateEstimated1RMForSet(100, 10, 0, 'barbell', BODY_WEIGHT_KG),
        5
      );
    });

    it('excludes skipped template sets from progress calculations', async () => {
      const fixture = buildFixture({
        exercises: [benchPress],
        sets: [
          { exerciseId: 'ex-1', workoutLogId: 'workout-1', weight: 100, reps: 8 },
          {
            exerciseId: 'ex-1',
            workoutLogId: 'workout-1',
            weight: 200,
            reps: 10,
            difficultyLevel: 0,
            completionStatus: 'skipped',
          },
        ],
        workouts: [
          { id: 'workout-1', startedAt: Date.now() - 1000, completedAt: Date.now() - 500 },
        ],
      });
      installFixture(fixture);

      const result = await WorkoutAnalytics.getProgressiveOverloadData('ex-1');

      expect(result).toHaveLength(1);
      expect(result[0]).toMatchObject({ weight: 100, reps: 8 });
    });

    it('should sort by date ascending', async () => {
      const fixture = buildFixture({
        exercises: [benchPress],
        sets: [
          { exerciseId: 'ex-1', workoutLogId: 'workout-2', weight: 105, reps: 10 },
          { exerciseId: 'ex-1', workoutLogId: 'workout-1', weight: 100, reps: 10 },
        ],
        workouts: [
          { id: 'workout-1', startedAt: Date.now() - 2000, completedAt: Date.now() - 1500 },
          { id: 'workout-2', startedAt: Date.now() - 1000, completedAt: Date.now() - 500 },
        ],
      });
      installFixture(fixture);

      const result = await WorkoutAnalytics.getProgressiveOverloadData('ex-1');

      expect(result[0].date).toBeLessThan(result[1].date);
    });

    it('should handle workout not found gracefully', async () => {
      const fixture = buildFixture({
        exercises: [benchPress],
        sets: [{ exerciseId: 'ex-1', workoutLogId: 'workout-1', weight: 100, reps: 10 }],
        workouts: [
          { id: 'workout-1', startedAt: Date.now() - 1000, completedAt: Date.now() - 500 },
        ],
      });
      installFixture(fixture);
      const baseGet = mockDatabase.get.getMockImplementation()!;
      mockDatabase.get.mockImplementation((table: string) => {
        const collection = baseGet(table);
        if (table === 'workout_logs') {
          return {
            ...collection,
            find: jest.fn().mockRejectedValue(new Error('Workout not found')),
          } as any;
        }
        return collection;
      });

      const result = await WorkoutAnalytics.getProgressiveOverloadData('ex-1');

      expect(result).toHaveLength(0);
    });

    it('should return empty array when no data', async () => {
      installFixture(buildFixture({}));

      const result = await WorkoutAnalytics.getProgressiveOverloadData('ex-1');

      expect(result).toEqual([]);
    });

    it('should skip sets when workout not found', async () => {
      const fixture = buildFixture({
        exercises: [benchPress],
        sets: [
          { exerciseId: 'ex-1', workoutLogId: 'workout-1', weight: 100, reps: 10 },
          { exerciseId: 'ex-1', workoutLogId: 'workout-2', weight: 105, reps: 10 },
        ],
        workouts: [
          { id: 'workout-1', startedAt: Date.now() - 2000, completedAt: Date.now() - 1500 },
          { id: 'workout-2', startedAt: Date.now() - 1000, completedAt: Date.now() - 500 },
        ],
      });
      installFixture(fixture);
      const baseGet = mockDatabase.get.getMockImplementation()!;
      mockDatabase.get.mockImplementation((table: string) => {
        const collection = baseGet(table);
        if (table === 'workout_logs') {
          return {
            ...collection,
            find: jest.fn(async (id: string) => {
              if (id === 'workout-2') {
                throw new Error('Workout not found');
              }
              return fixture.workout_logs.find((w) => w.id === id);
            }),
          } as any;
        }
        return collection;
      });

      const result = await WorkoutAnalytics.getProgressiveOverloadData('ex-1');

      expect(result).toHaveLength(1);
      expect(result[0].weight).toBe(100);
    });

    it('should not update workoutData when existing set has higher or equal volume', async () => {
      const fixture = buildFixture({
        exercises: [benchPress],
        sets: [
          { exerciseId: 'ex-1', workoutLogId: 'workout-1', weight: 100, reps: 10 },
          { exerciseId: 'ex-1', workoutLogId: 'workout-1', weight: 90, reps: 9 },
          { exerciseId: 'ex-1', workoutLogId: 'workout-1', weight: 100, reps: 10 },
        ],
        workouts: [
          { id: 'workout-1', startedAt: Date.now() - 1000, completedAt: Date.now() - 500 },
        ],
      });
      installFixture(fixture);

      const result = await WorkoutAnalytics.getProgressiveOverloadData('ex-1');

      expect(result).toHaveLength(1);
      expect(result[0].weight).toBe(100);
      expect(result[0].reps).toBe(10);
      expect(result[0].volume).toBe(vol(100, 10));
    });
  });
});
