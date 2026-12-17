/**
 * @jest-environment jsdom
 */

import { renderHook, waitFor } from '@testing-library/react';

import { useWorkoutSessionNotifications } from '@/hooks/useWorkoutSessionNotifications';
import { refreshAllNotifications } from '@/services/notificationRefresh';
import { NotificationService } from '@/services/NotificationService';

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: {
    getNotificationPreferences: jest.fn().mockResolvedValue({ activeWorkoutUpdateSeconds: 60 }),
  },
}));

jest.mock('@/services/notificationRefresh', () => ({ refreshAllNotifications: jest.fn() }));

jest.mock('@/services/NotificationService', () => ({
  NotificationService: {
    updateActiveWorkoutNotification: jest.fn().mockResolvedValue(undefined),
    scheduleUnfinishedWorkoutReminder: jest.fn().mockResolvedValue(undefined),
    scheduleWorkoutDurationWarning: jest.fn().mockResolvedValue(undefined),
    dismissActiveWorkoutNotification: jest.fn().mockResolvedValue(undefined),
    cancelWorkoutDurationWarning: jest.fn().mockResolvedValue(undefined),
    cancelUnfinishedWorkoutReminder: jest.fn().mockResolvedValue(undefined),
  },
}));

jest.mock('@/utils/inBackground', () => ({
  inBackground: (promise: Promise<unknown>) => void promise,
}));

const service = NotificationService as jest.Mocked<typeof NotificationService>;
const elapsed = { hours: 0, minutes: 12, seconds: 5 };
const activeLog = { id: 'log-1', workoutName: 'Push day', startedAt: 1_000 };

function render(overrides: Partial<Parameters<typeof useWorkoutSessionNotifications>[0]> = {}) {
  return renderHook(
    (props: Parameters<typeof useWorkoutSessionNotifications>[0]) =>
      useWorkoutSessionNotifications(props),
    {
      initialProps: {
        workoutLog: activeLog,
        elapsed,
        currentExerciseName: 'Bench Press',
        resolvedSetCount: 0,
        ...overrides,
      },
    }
  );
}

describe('useWorkoutSessionNotifications', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('shows the live notification with the workout, clock and current exercise', async () => {
    render();

    await waitFor(() =>
      expect(service.updateActiveWorkoutNotification).toHaveBeenCalledWith(
        'Push day',
        expect.any(String),
        'Bench Press',
        'log-1'
      )
    );
  });

  it('names an unnamed workout from the free training title', async () => {
    render({ workoutLog: { ...activeLog, workoutName: '' } });

    await waitFor(() =>
      expect(service.updateActiveWorkoutNotification).toHaveBeenCalledWith(
        'freeTraining.title',
        expect.any(String),
        'Bench Press',
        'log-1'
      )
    );
  });

  it('schedules the duration warning from the start time', () => {
    render();

    expect(service.scheduleWorkoutDurationWarning).toHaveBeenCalledWith(1_000);
  });

  it('schedules the unfinished reminder only once a set is resolved', () => {
    const { rerender } = render({ resolvedSetCount: 0 });
    expect(service.scheduleUnfinishedWorkoutReminder).not.toHaveBeenCalled();

    rerender({
      workoutLog: activeLog,
      elapsed,
      currentExerciseName: 'Bench Press',
      resolvedSetCount: 1,
    });

    expect(service.scheduleUnfinishedWorkoutReminder).toHaveBeenCalledWith('Push day');
  });

  it('does nothing without a workout', () => {
    render({ workoutLog: null });

    expect(service.updateActiveWorkoutNotification).not.toHaveBeenCalled();
    expect(service.scheduleWorkoutDurationWarning).not.toHaveBeenCalled();
    expect(service.scheduleUnfinishedWorkoutReminder).not.toHaveBeenCalled();
    expect(service.cancelUnfinishedWorkoutReminder).not.toHaveBeenCalled();
  });

  it('clears the live notification and duration warning on unmount', () => {
    const { unmount } = render();

    unmount();

    expect(service.dismissActiveWorkoutNotification).toHaveBeenCalled();
    expect(service.cancelWorkoutDurationWarning).toHaveBeenCalled();
  });

  it('cancels the reminder and re-plans notifications when the workout finishes', () => {
    const { rerender } = render({ resolvedSetCount: 2 });
    expect(service.cancelUnfinishedWorkoutReminder).not.toHaveBeenCalled();

    rerender({
      workoutLog: { ...activeLog, completedAt: 5_000 } as typeof activeLog,
      elapsed,
      currentExerciseName: 'Bench Press',
      resolvedSetCount: 2,
    });

    expect(service.cancelUnfinishedWorkoutReminder).toHaveBeenCalledTimes(1);
    expect(refreshAllNotifications).toHaveBeenCalledTimes(1);
    expect(service.scheduleUnfinishedWorkoutReminder).toHaveBeenCalledTimes(1);
  });

  it('does not show the live notification for a finished workout', () => {
    render({ workoutLog: { ...activeLog, completedAt: 5_000 } as typeof activeLog });

    expect(service.updateActiveWorkoutNotification).not.toHaveBeenCalled();
    expect(service.scheduleWorkoutDurationWarning).not.toHaveBeenCalled();
  });
});
