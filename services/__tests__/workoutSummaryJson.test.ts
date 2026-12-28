import { buildWorkoutSummaryFromDetails } from '@/services/workoutSummaryJson';

jest.mock('@/database/services/WorkoutService', () => ({
  WorkoutService: { getWorkoutWithDetails: jest.fn() },
}));

const details = {
  workoutLog: {
    workoutName: 'Push day',
    startedAt: Date.UTC(2026, 0, 5, 10, 0, 0),
    completedAt: Date.UTC(2026, 0, 5, 10, 45, 0),
    totalVolume: 1000,
    exhaustionLevel: 3,
    workoutScore: 8,
  },
  sets: [
    {
      exerciseId: 'bench',
      reps: 5,
      weight: 100,
      partials: 1,
      repsInReserve: 2,
      rirRecorded: true,
      completionStatus: 'performed' as const,
      setType: 'normal',
    },
    {
      exerciseId: 'bench',
      reps: 8,
      weight: 60,
      repsInReserve: 4,
      rirRecorded: false,
      completionStatus: 'performed' as const,
      setType: 'normal',
    },
    {
      exerciseId: 'bench',
      reps: 10,
      weight: 40,
      completionStatus: 'performed' as const,
      setType: 'warmup',
    },
    {
      exerciseId: 'bench',
      reps: 12,
      weight: 40,
      completionStatus: 'skipped' as const,
      setType: 'normal',
    },
  ],
  exercises: [{ id: 'bench', name: 'Bench Press', muscleGroup: 'chest' }],
};

describe('buildWorkoutSummaryFromDetails', () => {
  it('writes the metric summary with kilograms and no muscle group', () => {
    const summary = JSON.parse(buildWorkoutSummaryFromDetails(details, 'metric', 'en-US'));

    expect(summary).toEqual({
      title: 'Push day',
      date: '2026-01-05T10:00:00.000Z',
      duration: 45,
      totalVolume: '1000 kg',
      exhaustionLevel: 3,
      workoutScore: 8,
      exercises: [
        {
          name: 'Bench Press',
          sets: [
            { reps: 5, weight: 100, partials: 1, repsInReserve: 2 },
            { reps: 8, weight: 60, partials: 0, repsInReserve: undefined },
          ],
        },
      ],
    });
  });

  it('writes the imperial summary with pounds converted per set', () => {
    const summary = JSON.parse(buildWorkoutSummaryFromDetails(details, 'imperial', 'en-US'));

    expect(summary.totalVolume).toBe('2204.6 lbs');
    expect(summary.exercises[0].sets).toEqual([
      { reps: 5, weight: 220.5, partials: 1, repsInReserve: 2 },
      { reps: 8, weight: 132.3, partials: 0, repsInReserve: undefined },
    ]);
    expect(summary.exercises[0]).not.toHaveProperty('muscleGroup');
  });
});
