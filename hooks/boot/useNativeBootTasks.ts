import { useEffect } from 'react';
import { Platform } from 'react-native';

import { waitForDbReady } from '@/database/dbReady';
import { enforceCloudAiAge } from '@/services/aiAccess';
import { recoverInterruptedCoachReply } from '@/services/coachReplyStream';
import { healthDataSyncService } from '@/services/healthDataSync';
import { refreshAllNotifications } from '@/services/notificationRefresh';
import { NotificationService } from '@/services/NotificationService';
import { getActiveWorkoutLogId } from '@/utils/activeWorkoutStorage';
import { captureBootException } from '@/utils/bootErrorReporting';
import { configureDailyTasks } from '@/utils/configureDailyTasks';

async function reportingFailure(context: string, task: () => Promise<unknown>) {
  try {
    await task();
  } catch (error) {
    captureBootException(error, context);
  }
}

async function bootNotifications() {
  await reportingFailure('NotificationService.bootInit', async () => {
    await NotificationService.configure();

    if (!(await getActiveWorkoutLogId())) {
      void NotificationService.dismissActiveWorkoutNotification().catch((error: unknown) =>
        captureBootException(error, 'NotificationService.dismissActiveWorkoutNotification')
      );
    }

    await waitForDbReady();
    await refreshAllNotifications();
  });
}

async function syncHealthData() {
  await waitForDbReady();
  await healthDataSyncService
    .syncFromHealthPlatform({ lookbackDays: 7, trigger: 'background' })
    .catch(() => undefined);
}

async function runStartupTasks() {
  await waitForDbReady();

  await reportingFailure('recoverInterruptedCoachReply', recoverInterruptedCoachReply);
  await reportingFailure('enforceCloudAiAge', enforceCloudAiAge);
  await reportingFailure('configureDailyTasks.bootStartup', configureDailyTasks);
}

export function useNativeBootTasks() {
  useEffect(() => {
    if (Platform.OS === 'web') {
      return;
    }

    Promise.all([bootNotifications(), syncHealthData(), runStartupTasks()]).catch((err) =>
      captureBootException(err, 'AppBoot.nativeBootTasks')
    );
  }, []);
}
