import { SETTINGS } from '@/constants/settingDefinitions';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { COMEBACK_WELCOME_NOTIFICATION_TYPE } from '@/constants/notificationActions';
import { SettingsService } from '@/database/services/SettingsService';
import i18n from '@/lang/lang';
import {
  cancelScheduledByType,
  loadNotificationPreferences,
} from '@/services/notificationScheduling';
import {
  type ComebackReminderContext,
  planWelcomeBackNudge,
} from '@/utils/comeback/comebackNotifications';

const WELCOME_NOTIFICATION_ID = 'comeback-welcome-notification';

export class ComebackNotificationService {
  static async scheduleWelcomeBack(context: ComebackReminderContext): Promise<void> {
    if (Platform.OS === 'web') {
      return;
    }

    await cancelScheduledByType(COMEBACK_WELCOME_NOTIFICATION_TYPE);
    if (!(await SettingsService.get(SETTINGS.notifications))) {
      return;
    }

    const date = planWelcomeBackNudge(context, await loadNotificationPreferences());
    if (!date) {
      return;
    }

    await Notifications.scheduleNotificationAsync({
      identifier: WELCOME_NOTIFICATION_ID,
      content: {
        title: i18n.t('notifications.types.comebackWelcome.title'),
        body: i18n.t('notifications.types.comebackWelcome.body'),
        data: { type: COMEBACK_WELCOME_NOTIFICATION_TYPE },
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date },
    });
  }
}
