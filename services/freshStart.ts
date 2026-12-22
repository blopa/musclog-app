import { SETTINGS } from '@/constants/settingDefinitions';
import { ExerciseGoalService } from '@/database/services/ExerciseGoalService';
import { SettingsService } from '@/database/services/SettingsService';
import { refreshAllNotifications } from '@/services/notificationRefresh';
import type { FreshStartCommitment, FreshStartState } from '@/utils/freshStart/types';
import { inBackground } from '@/utils/inBackground';

export async function joinFreshStart(input: {
  seasonYear: number;
  commitment: FreshStartCommitment;
  now?: number;
}): Promise<FreshStartState> {
  const { seasonYear, commitment } = input;

  if (commitment.training) {
    await ExerciseGoalService.saveGoal({
      goalType: 'consistency',
      targetSessionsPerWeek: commitment.training.perWeek,
    });
  }

  const next = await SettingsService.update(
    SETTINGS.freshStartState,
    (current): FreshStartState => ({
      seasonYear,
      status: 'joined',
      joinedAt:
        current.status === 'joined' &&
        current.seasonYear === seasonYear &&
        current.joinedAt !== null
          ? current.joinedAt
          : (input.now ?? Date.now()),
      training: commitment.training,
      food: commitment.food,
    })
  );

  inBackground(refreshAllNotifications(), 'freshStart.refreshNotifications');

  return next;
}

export async function dismissFreshStart(seasonYear: number): Promise<FreshStartState> {
  const next = await SettingsService.update(SETTINGS.freshStartState, (): FreshStartState => ({
    seasonYear,
    status: 'dismissed',
    joinedAt: null,
    training: null,
    food: null,
  }));

  inBackground(refreshAllNotifications(), 'freshStart.refreshNotifications');

  return next;
}
