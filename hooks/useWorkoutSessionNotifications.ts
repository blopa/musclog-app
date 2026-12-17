import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { SettingsService } from '@/database/services/SettingsService';
import { refreshAllNotifications } from '@/services/notificationRefresh';
import { NotificationService } from '@/services/NotificationService';
import { inBackground } from '@/utils/inBackground';
import {
  activeWorkoutClock,
  type ActiveWorkoutUpdateSeconds,
  DEFAULT_NOTIFICATION_PREFERENCES,
} from '@/utils/notificationPolicy';

type SessionNotificationLog = {
  id: string;
  workoutName: string;
  startedAt: number;
  completedAt?: number;
};

type UseWorkoutSessionNotificationsParams = {
  workoutLog: SessionNotificationLog | null | undefined;
  elapsed: { hours: number; minutes: number; seconds: number };
  currentExerciseName: string | undefined;
  resolvedSetCount: number;
};

export function useWorkoutSessionNotifications({
  workoutLog,
  elapsed,
  currentExerciseName,
  resolvedSetCount,
}: UseWorkoutSessionNotificationsParams) {
  const { t } = useTranslation();
  const [updateSeconds, setUpdateSeconds] = useState<ActiveWorkoutUpdateSeconds>(
    DEFAULT_NOTIFICATION_PREFERENCES.activeWorkoutUpdateSeconds
  );
  const workoutName = workoutLog?.workoutName || t('freeTraining.title');
  const logId = workoutLog?.id;
  const startedAt = workoutLog?.startedAt;
  const isFinished = Boolean(workoutLog?.completedAt);
  const notificationDuration = activeWorkoutClock(
    elapsed.hours,
    elapsed.minutes,
    elapsed.seconds,
    updateSeconds
  );

  useEffect(() => {
    void SettingsService.getNotificationPreferences()
      .then((prefs) => setUpdateSeconds(prefs.activeWorkoutUpdateSeconds))
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (logId && !isFinished) {
      inBackground(
        NotificationService.updateActiveWorkoutNotification(
          workoutName,
          notificationDuration,
          currentExerciseName,
          logId
        ),
        'WorkoutSessionScreen.updateActiveWorkoutNotification'
      );
    }
  }, [logId, isFinished, workoutName, notificationDuration, currentExerciseName]);

  useEffect(() => {
    if (logId && !isFinished && resolvedSetCount > 0) {
      void NotificationService.scheduleUnfinishedWorkoutReminder(workoutName);
    }
  }, [logId, isFinished, resolvedSetCount, workoutName]);

  useEffect(() => {
    if (logId && !isFinished && startedAt !== undefined) {
      inBackground(
        NotificationService.scheduleWorkoutDurationWarning(startedAt),
        'WorkoutSessionScreen.scheduleWorkoutDurationWarning'
      );
    }

    return () => {
      inBackground(
        NotificationService.dismissActiveWorkoutNotification(),
        'WorkoutSessionScreen.dismissActiveWorkoutNotification'
      );
      inBackground(
        NotificationService.cancelWorkoutDurationWarning(),
        'WorkoutSessionScreen.cancelWorkoutDurationWarning'
      );
    };
  }, [logId, isFinished, startedAt]);

  useEffect(() => {
    if (!isFinished) {
      return;
    }

    void NotificationService.cancelUnfinishedWorkoutReminder();
    inBackground(refreshAllNotifications(), 'workout-session.refreshNotifications');
  }, [isFinished]);
}
