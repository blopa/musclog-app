import * as Notifications from 'expo-notifications';

import { SettingsService } from '@/database/services/SettingsService';
import {
  DEFAULT_NOTIFICATION_PREFERENCES,
  type NotificationPreferences,
} from '@/utils/notificationPolicy';

type ScheduledNotification = Notifications.NotificationRequest;

export async function cancelScheduledWhere(
  matches: (notification: ScheduledNotification) => boolean,
  scheduled?: ScheduledNotification[]
): Promise<void> {
  const all = scheduled ?? (await Notifications.getAllScheduledNotificationsAsync());
  await Promise.all(
    all
      .filter(matches)
      .map((notification) =>
        Notifications.cancelScheduledNotificationAsync(notification.identifier)
      )
  );
}

export const cancelScheduledByType = (type: string, scheduled?: ScheduledNotification[]) =>
  cancelScheduledWhere((notification) => notification.content.data?.type === type, scheduled);

export async function loadNotificationPreferences(): Promise<NotificationPreferences> {
  try {
    return await SettingsService.getNotificationPreferences();
  } catch {
    return { ...DEFAULT_NOTIFICATION_PREFERENCES };
  }
}
