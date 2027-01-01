import { isSameDay } from 'date-fns';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { FRESH_START_NOTIFICATION_TYPE } from '@/constants/notificationActions';
import { SETTINGS } from '@/constants/settingDefinitions';
import { ActivityRepository } from '@/database/repositories/ActivityRepository';
import { SettingsService } from '@/database/services/SettingsService';
import i18n from '@/lang/lang';
import {
  cancelScheduledByType,
  loadNotificationPreferences,
} from '@/services/notificationScheduling';
import { NotificationService } from '@/services/NotificationService';
import { formatLocalCalendarDayIso } from '@/utils/calendarDate';
import { planFreshStartReminders } from '@/utils/freshStart/reminders';
import { freshStartWindow } from '@/utils/freshStart/season';

export const freshStartNotificationIdentifier = (date: Date) =>
  `fresh-start-${formatLocalCalendarDayIso(date)}`;

async function trainedOn(now: Date): Promise<boolean> {
  try {
    const { lastWorkoutAt } = await ActivityRepository.lastActivity();
    return lastWorkoutAt !== null && isSameDay(new Date(lastWorkoutAt), now);
  } catch {
    return false;
  }
}

export class FreshStartNotificationService {
  static async scheduleFreshStartReminders(): Promise<void> {
    if (Platform.OS === 'web') {
      return;
    }

    await cancelScheduledByType(FRESH_START_NOTIFICATION_TYPE);
    if (!(await SettingsService.get(SETTINGS.notifications))) {
      return;
    }

    const state = await SettingsService.get(SETTINGS.freshStartState);
    const now = new Date();
    const dates = planFreshStartReminders({
      now,
      state,
      window: freshStartWindow(now),
      prefs: await loadNotificationPreferences(),
      trainedToday: await trainedOn(now),
    });

    for (const date of dates) {
      await Notifications.scheduleNotificationAsync({
        identifier: freshStartNotificationIdentifier(date),
        content: {
          title: i18n.t('freshStart.notification.title'),
          body: i18n.t('freshStart.notification.body'),
          data: { type: FRESH_START_NOTIFICATION_TYPE },
        },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date },
      });
    }
  }

  static async ensureReminderPermission(): Promise<boolean> {
    if (Platform.OS === 'web') {
      return false;
    }

    await NotificationService.configure();
    if (!(await NotificationService.requestPermissions())) {
      return false;
    }

    return SettingsService.get(SETTINGS.notifications);
  }
}
