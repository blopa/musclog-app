import './weeklyProgressionMocks';

import { database } from '@/database/database-instance';
import type WorkoutLog from '@/database/models/WorkoutLog';
import type WorkoutLogExercise from '@/database/models/WorkoutLogExercise';
import type WorkoutLogSet from '@/database/models/WorkoutLogSet';
import { TrainingWeekRepository } from '@/database/repositories/TrainingWeekRepository';
import { SettingsService } from '@/database/services/SettingsService';
import { WorkoutProgressionService } from '@/database/services/WorkoutProgressionService';
import { parseComebackState } from '@/utils/comeback/comebackState';
import { startedState } from '@/utils/comeback/comebackTransitions';

import { settingsGetMock } from './settingsGetMock';
import { today, useWeeklyProgressionDatabase, workout } from './weeklyProgressionHarness';

useWeeklyProgressionDatabase();

const DAY_MS = 24 * 60 * 60 * 1000;

type Seeded = Awaited<ReturnType<typeof workout>>;

async function completedSession({ ex, template, te }: Seeded, daysAgo: number, weight: number) {
  const completedAt = Date.now() - daysAgo * DAY_MS;
  await database.write(async () => {
    const log = database.get<WorkoutLog>('workout_logs').prepareCreate((r) => {
      r.templateId = template.id;
      r.workoutName = 'Upper';
      r.startedAt = completedAt;
      r.completedAt = completedAt;
      r.createdAt = completedAt;
      r.updatedAt = completedAt;
    });
    const block = database.get<WorkoutLogExercise>('workout_log_exercises').prepareCreate((r) => {
      r.workoutLogId = log.id;
      r.exerciseId = ex.id;
      r.templateExerciseId = te.id;
      r.exerciseOrder = 1;
      r.createdAt = completedAt;
      r.updatedAt = completedAt;
    });
    const sets = [1, 2, 3].map((order) =>
      database.get<WorkoutLogSet>('workout_log_sets').prepareCreate((r) => {
        r.logExerciseId = block.id;
        r.setOrder = order;
        r.weight = weight;
        r.reps = 10;
        r.restTimeAfter = 90;
        r.completionStatus = 'performed';
        r.setType = 'normal';
        r.rirRecorded = false;
      })
    );
    await database.batch(log, block, ...sets);
  });
}

describe('the load a comeback starts from', () => {
  afterEach(() => jest.restoreAllMocks());

  it('ignores a lighter week taken just before the break', async () => {
    const seeded = await workout(undefined);
    await completedSession(seeded, 45, 100);
    await completedSession(seeded, 40, 90);
    jest
      .spyOn(TrainingWeekRepository, 'lighterWeekWindows')
      .mockResolvedValue([{ from: Date.now() - 41 * DAY_MS, until: Date.now() - 39 * DAY_MS }]);
    const comebackState = startedState(parseComebackState(null), {
      track: 'workout',
      answers: { breakLength: '1to3m', daysPerWeek: 2 },
      today: today(),
    });
    SettingsService.get = settingsGetMock({ workoutAutonomy: 'manual', comebackState });

    await WorkoutProgressionService.applyStartProgression(seeded.log.id);

    const first = await database.get<WorkoutLogSet>('workout_log_sets').find(seeded.sets[0].id);
    expect(first.weight).toBe(80);
  });
});
