import { ExerciseGoalService } from '@/database/services/ExerciseGoalService';
import { SETTINGS } from '@/constants/settingDefinitions';
import { SettingsService } from '@/database/services/SettingsService';
import { dismissFreshStart, joinFreshStart } from '@/services/freshStart';
import { refreshAllNotifications } from '@/services/notificationRefresh';
import type { FreshStartState } from '@/utils/freshStart/types';

jest.mock('@/database/services/ExerciseGoalService', () => ({
  ExerciseGoalService: { saveGoal: jest.fn() },
}));
jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: { update: jest.fn() },
}));
jest.mock('@/services/notificationRefresh', () => ({ refreshAllNotifications: jest.fn() }));

const training = { perWeek: 3, weekdays: [0, 2, 4], time: '18:00', remind: true };
const food = { daysPerWeek: 5 };
let stored: FreshStartState;

beforeEach(() => {
  jest.clearAllMocks();
  stored = { seasonYear: 0, status: 'none', joinedAt: null, training: null, food: null };
  (ExerciseGoalService.saveGoal as jest.Mock).mockResolvedValue({});
  (refreshAllNotifications as jest.Mock).mockResolvedValue(undefined);
  (SettingsService.update as jest.Mock).mockImplementation(
    async (_setting: unknown, updater: (current: FreshStartState) => FreshStartState) => {
      stored = updater(stored);

      return stored;
    }
  );
});

describe('joinFreshStart', () => {
  it('writes the goal first, then the state, then refreshes reminders', async () => {
    const order: string[] = [];
    (ExerciseGoalService.saveGoal as jest.Mock).mockImplementation(async () => {
      order.push('goal');
    });
    (SettingsService.update as jest.Mock).mockImplementation(
      async (_setting: unknown, updater: (current: FreshStartState) => FreshStartState) => {
        order.push('state');

        return updater(stored);
      }
    );

    const result = await joinFreshStart({
      seasonYear: 2026,
      commitment: { training, food },
      now: 1000,
    });

    expect(order).toEqual(['goal', 'state']);
    expect(ExerciseGoalService.saveGoal).toHaveBeenCalledWith({
      goalType: 'consistency',
      targetSessionsPerWeek: 3,
    });
    expect(SettingsService.update).toHaveBeenCalledWith(
      SETTINGS.freshStartState,
      expect.any(Function)
    );
    expect(result).toEqual({ seasonYear: 2026, status: 'joined', joinedAt: 1000, training, food });
    expect(refreshAllNotifications).toHaveBeenCalledTimes(1);
  });

  it('keeps the original joinedAt when re-joining in the same season', async () => {
    stored = { seasonYear: 2026, status: 'joined', joinedAt: 500, training, food: null };

    const result = await joinFreshStart({
      seasonYear: 2026,
      commitment: { training: { ...training, perWeek: 4 }, food: null },
      now: 9000,
    });

    expect(result.joinedAt).toBe(500);
    expect(result.training?.perWeek).toBe(4);
  });

  it('uses the new time for a different season', async () => {
    stored = { seasonYear: 2025, status: 'joined', joinedAt: 500, training, food: null };

    const result = await joinFreshStart({
      seasonYear: 2026,
      commitment: { training, food: null },
      now: 9000,
    });

    expect(result.joinedAt).toBe(9000);
  });

  it('writes no goal for a food-only join', async () => {
    await joinFreshStart({ seasonYear: 2026, commitment: { training: null, food }, now: 1 });

    expect(ExerciseGoalService.saveGoal).not.toHaveBeenCalled();
    expect(stored.food).toEqual(food);
  });

  it('does not write the state when the goal save fails', async () => {
    (ExerciseGoalService.saveGoal as jest.Mock).mockRejectedValue(new Error('boom'));

    await expect(
      joinFreshStart({ seasonYear: 2026, commitment: { training, food: null } })
    ).rejects.toThrow('boom');
    expect(SettingsService.update).not.toHaveBeenCalled();
  });
});

describe('dismissFreshStart', () => {
  it('clears the commitment and refreshes reminders', async () => {
    stored = { seasonYear: 2026, status: 'joined', joinedAt: 5, training, food };

    const result = await dismissFreshStart(2026);

    expect(result).toEqual({
      seasonYear: 2026,
      status: 'dismissed',
      joinedAt: null,
      training: null,
      food: null,
    });
    expect(refreshAllNotifications).toHaveBeenCalledTimes(1);
  });
});
