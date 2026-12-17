import { useEffect } from 'react';
import { Platform } from 'react-native';

import { captureBootException } from '@/utils/bootErrorReporting';
import {
  addNotificationResponseReceivedListener,
  getLastNotificationResponseAsync,
  handleNotificationResponse,
} from '@/utils/notifications';

export function useNotificationResponses() {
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
}
