import { focusManager } from '@tanstack/react-query';
import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';

import { waitForDbReady } from '@/database/dbReady';
import { refreshAiModelList } from '@/services/aiModelList';
import { refreshAllNotifications } from '@/services/notificationRefresh';
import { checkPendingSupporter } from '@/services/supporter/supporterService';
import { captureBootException } from '@/utils/bootErrorReporting';

function checkSupporter() {
  checkPendingSupporter().catch((err) => captureBootException(err, 'checkPendingSupporter'));
}

function refreshNotificationsWhenReady() {
  void waitForDbReady()
    .then(() => refreshAllNotifications())
    .catch(() => undefined);
}

export function useForegroundTasks() {
  useEffect(() => {
    void refreshAiModelList();

    if (Platform.OS === 'web') {
      return;
    }

    checkSupporter();

    const subscription = AppState.addEventListener('change', (status) => {
      focusManager.setFocused(status === 'active');

      if (status === 'active') {
        checkSupporter();
        refreshNotificationsWhenReady();
        void refreshAiModelList();
      }
    });

    return () => subscription.remove();
  }, []);
}
