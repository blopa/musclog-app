import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { SettingsService } from '@/database/services/SettingsService';
import { createGeneration } from '@/utils/generation';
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

type ScheduleRequest = Parameters<typeof Notifications.scheduleNotificationAsync>[0];

function withAndroidChannel(
  trigger: Notifications.NotificationTriggerInput,
  channelId: string
): Notifications.NotificationTriggerInput {
  if (trigger === null) {
    return Platform.select<Notifications.NotificationTriggerInput>({
      android: { channelId },
      default: null,
    });
  }

  return {
    ...trigger,
    ...Platform.select({ android: { channelId: trigger.channelId ?? channelId } }),
  } as Notifications.NotificationTriggerInput;
}

export function scheduleOnChannel(request: ScheduleRequest, channelId: string): Promise<string> {
  return Notifications.scheduleNotificationAsync({
    ...request,
    trigger: withAndroidChannel(request.trigger, channelId),
  });
}

export class LatestNotificationSlot {
  private readonly latest = createGeneration();
  private readonly pending = new Set<Promise<unknown>>();

  begin(): number {
    return this.latest.begin();
  }

  invalidate(): void {
    this.latest.invalidate();
  }

  isCurrent(generation: number): boolean {
    return this.latest.isCurrent(generation);
  }

  async schedule(generation: number, request: ScheduleRequest, channelId: string): Promise<void> {
    if (!this.latest.isCurrent(generation)) {
      return;
    }

    const pending = scheduleOnChannel(request, channelId);
    this.pending.add(pending);
    try {
      await pending;
    } finally {
      this.pending.delete(pending);
    }
  }

  async settle(): Promise<void> {
    await Promise.all([...this.pending].map((pending) => pending.catch(() => {})));
  }
}
