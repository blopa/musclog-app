import { Platform } from 'react-native';

import { SETTINGS } from '@/constants/settingDefinitions';
import {
  DEFAULT_TRACKING_FOCUS,
  type TrackingFocus,
  tracksNutrition,
  tracksWorkouts,
} from '@/constants/trackingFocus';
import { ActivityRepository } from '@/database/repositories/ActivityRepository';
import { SettingsService } from '@/database/services/SettingsService';
import { ComebackNotificationService } from '@/services/ComebackNotificationService';
import { CycleNotificationService } from '@/services/CycleNotificationService';
import { FreshStartNotificationService } from '@/services/FreshStartNotificationService';
import { NotificationService } from '@/services/NotificationService';
import { NutritionNotificationService } from '@/services/NutritionNotificationService';
import { YearReviewNotificationService } from '@/services/YearReviewNotificationService';
import { settleGraduatedComeback } from '@/utils/comeback/adaptiveComeback';
import {
  type ComebackReminderContext,
  shouldBackOffReminders,
} from '@/utils/comeback/comebackNotifications';
import { isComebackPaused } from '@/utils/comeback/comebackPause';

async function loadComebackContext(focus: TrackingFocus): Promise<ComebackReminderContext> {
  const now = Date.now();
  try {
    const [activity, state] = await Promise.all([
      ActivityRepository.lastActivity(),
      SettingsService.get(SETTINGS.comebackState),
    ]);
    const stamps = [
      tracksWorkouts(focus) ? activity.lastWorkoutAt : null,
      tracksNutrition(focus) ? activity.lastFoodAt : null,
      activity.lastWeighInAt,
    ].filter((value): value is number => value !== null);

    return {
      lastActivityAt: stamps.length > 0 ? Math.max(...stamps) : null,
      comebackActive: settleGraduatedComeback(state, now).status === 'active',
      ...(isComebackPaused(state) ? { comebackPaused: true } : {}),
      now,
    };
  } catch {
    return { lastActivityAt: null, comebackActive: false, now };
  }
}

async function loadTrackingFocus(): Promise<TrackingFocus> {
  try {
    return await SettingsService.get(SETTINGS.trackingFocus);
  } catch {
    return DEFAULT_TRACKING_FOCUS;
  }
}

export async function refreshAllNotifications(): Promise<void> {
  if (Platform.OS === 'web') {
    return;
  }

  const focus = await loadTrackingFocus();
  const comeback = await loadComebackContext(focus);
  const backOff = shouldBackOffReminders(comeback);

  await Promise.all([
    NotificationService.scheduleWorkoutReminders({ backOff: backOff || !tracksWorkouts(focus) }),
    NotificationService.scheduleGoalAtRiskReminder({ backOff: backOff || !tracksWorkouts(focus) }),
    NutritionNotificationService.scheduleNutritionOverview({
      backOff: backOff || !tracksNutrition(focus),
    }),
    NutritionNotificationService.scheduleCheckinNotifications({ focus }),
    CycleNotificationService.scheduleMenstrualCycleNotifications(),
    ComebackNotificationService.scheduleWelcomeBack(comeback),
    YearReviewNotificationService.scheduleYearReview({ backOff }).catch(() => undefined),
    FreshStartNotificationService.scheduleFreshStartReminders().catch(() => undefined),
  ]);
}

export async function refreshNutritionOverview(): Promise<void> {
  if (Platform.OS === 'web') {
    return;
  }

  const [isNotificationsEnabled, isOverviewEnabled] = await Promise.all([
    SettingsService.getNotifications(),
    SettingsService.get(SETTINGS.notificationsNutritionOverview),
  ]);
  if (!isNotificationsEnabled || !isOverviewEnabled) {
    await NutritionNotificationService.scheduleNutritionOverview({ backOff: true });
    return;
  }

  const focus = await loadTrackingFocus();
  if (!tracksNutrition(focus)) {
    await NutritionNotificationService.scheduleNutritionOverview({ backOff: true });
    return;
  }

  const backOff = shouldBackOffReminders(await loadComebackContext(focus));

  await NutritionNotificationService.scheduleNutritionOverview({
    backOff,
  });
}
