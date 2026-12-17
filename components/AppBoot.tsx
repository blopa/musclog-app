import { focusManager } from '@tanstack/react-query';
import { useSegments } from 'expo-router';
import { useEffect } from 'react';
import { AppState, AppStateStatus, Platform } from 'react-native';

import { isStaticExport } from '@/constants/platform';
import { runDatabaseBootSequence, stopDatabaseBootProgress } from '@/database/dbBootCoordinator';
import { waitForDbReady } from '@/database/dbReady';
import { enforceCloudAiAge } from '@/services/aiAccess';
import { recoverInterruptedCoachReply } from '@/services/coachReplyStream';
import { healthDataSyncService } from '@/services/healthDataSync';
import { refreshAllNotifications } from '@/services/notificationRefresh';
import { NotificationService } from '@/services/NotificationService';
import { checkPendingSupporter } from '@/services/supporter/supporterService';
import { getActiveWorkoutLogId, pruneWorkoutInsights } from '@/utils/activeWorkoutStorage';
import { captureBootException } from '@/utils/bootErrorReporting';
import { configureDailyTasks } from '@/utils/configureDailyTasks';
import { setCurrentRoute } from '@/utils/currentRoute';
import { removeOrphanDraftPhotos } from '@/utils/drafts/draftStore';
import { inBackground } from '@/utils/inBackground';
import {
  addNotificationResponseReceivedListener,
  getLastNotificationResponseAsync,
  handleNotificationResponse,
} from '@/utils/notifications';

export function AppBoot() {
  const segments = useSegments();

  useEffect(() => {
    let cancelled = false;

    void runDatabaseBootSequence(() => cancelled);

    return () => {
      cancelled = true;
      stopDatabaseBootProgress();
    };
  }, []);

  useEffect(() => {
    setCurrentRoute(segments);
  }, [segments]);

  useEffect(() => {
    if (!isStaticExport) {
      inBackground(removeOrphanDraftPhotos(), 'AppBoot.removeOrphanDraftPhotos');
    }
  }, []);

  useEffect(() => {
    if (isStaticExport) {
      return;
    }

    const isInsideWorkoutDomain = segments[0] === 'workout';
    if (!isInsideWorkoutDomain) {
      pruneWorkoutInsights().catch((err) =>
        captureBootException(err, 'WorkoutInsights.pruneOrphans')
      );
    }
  }, [segments]);

  useEffect(() => {
    if (Platform.OS === 'web' || isStaticExport) {
      return;
    }

    const notificationInit = NotificationService.configure()
      .then(async () => {
        const activeWorkoutLogId = await getActiveWorkoutLogId();
        if (!activeWorkoutLogId) {
          void NotificationService.dismissActiveWorkoutNotification().catch((error: unknown) =>
            captureBootException(error, 'NotificationService.dismissActiveWorkoutNotification')
          );
        }

        await waitForDbReady();

        await refreshAllNotifications();
      })
      .catch((err) => captureBootException(err, 'NotificationService.bootInit'));

    void Promise.all([
      waitForDbReady().then(() =>
        healthDataSyncService
          .syncFromHealthPlatform({ lookbackDays: 7, trigger: 'background' })
          .catch(() => undefined)
      ),
      waitForDbReady()
        .then(() => recoverInterruptedCoachReply())
        .catch((err) => captureBootException(err, 'recoverInterruptedCoachReply'))
        .then(() => enforceCloudAiAge())
        .catch((err) => captureBootException(err, 'enforceCloudAiAge'))
        .then(() => configureDailyTasks())
        .catch((err) => captureBootException(err, 'configureDailyTasks.bootStartup')),
      notificationInit,
    ]).catch((err) => captureBootException(err, 'AppBoot.nativeBootTasks'));
  }, []);

  useEffect(() => {
    if (Platform.OS === 'web' || isStaticExport) {
      return;
    }

    const check = () => {
      checkPendingSupporter().catch((err) => captureBootException(err, 'checkPendingSupporter'));
    };

    check();

    const subscription = AppState.addEventListener('change', (status) => {
      if (status === 'active') {
        check();
      }
    });

    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (Platform.OS === 'web') {
      return;
    }

    getLastNotificationResponseAsync()
      .then((response) => {
        if (response) {
          return handleNotificationResponse(response);
        }
      })
      .catch((err: unknown) => captureBootException(err, 'NotificationService.coldStartResponse'));

    // eslint-disable-next-line @typescript-eslint/no-misused-promises
    const subscription = addNotificationResponseReceivedListener(handleNotificationResponse);

    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (isStaticExport) {
      return;
    }

    function onAppStateChange(status: AppStateStatus) {
      if (Platform.OS !== 'web') {
        focusManager.setFocused(status === 'active');
      }

      if (status === 'active' && Platform.OS !== 'web') {
        void waitForDbReady()
          .then(() => refreshAllNotifications())
          .catch(() => undefined);
      }
    }

    const subscription = AppState.addEventListener('change', onAppStateChange);

    return () => subscription.remove();
  }, []);

  return null;
}
