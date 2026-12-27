import { Q } from '@nozbe/watermelondb';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { SETTINGS } from '@/constants/settingDefinitions';
import { type TrackingFocus, tracksNutrition } from '@/constants/trackingFocus';
import { database } from '@/database';
import NutritionCheckin from '@/database/models/NutritionCheckin';
import type WeeklyReview from '@/database/models/WeeklyReview';
import { NutritionGoalService } from '@/database/services/NutritionGoalService';
import { SettingsService } from '@/database/services/SettingsService';
import i18n from '@/lang/lang';
import {
  cancelScheduledByType,
  cancelScheduledWhere,
  loadNotificationPreferences,
} from '@/services/notificationScheduling';
import { nutritionOverviewBody } from '@/services/nutritionOverviewBody';
import { localDayKeyPlusCalendarDaysFromNow, localDayStartMs } from '@/utils/calendarDate';
import { isComebackPaused } from '@/utils/comeback/comebackPause';
import { isSuppressed, planNutritionOverview } from '@/utils/notificationPolicy';
import { createSerialQueue } from '@/utils/serialQueue';
import { weeklyReviewHalves } from '@/utils/weeklyReviewEmptyState';
import { weeklyReviewPeriod } from '@/utils/weeklyReviewPeriod';

const overviewQueue = createSerialQueue();
const NUTRITION_OVERVIEW_TYPE = 'nutrition-overview';

interface DesiredOverviewNotification {
  identifier: string;
  date: Date;
  title: string;
  body: string;
}

function scheduledTriggerTimestamp(notification: Notifications.NotificationRequest): number | null {
  const trigger = notification.trigger as
    { date?: Date | number; value?: number } | null | undefined;
  if (trigger?.date instanceof Date) {
    return trigger.date.getTime();
  }

  if (typeof trigger?.date === 'number') {
    return trigger.date;
  }

  if (typeof trigger?.value === 'number') {
    return trigger.value;
  }

  const dataTriggerAt = notification.content.data?.triggerAt;
  return typeof dataTriggerAt === 'number' ? dataTriggerAt : null;
}

function isSameOverviewNotification(
  existing: Notifications.NotificationRequest,
  desired: DesiredOverviewNotification
): boolean {
  return (
    existing.identifier === desired.identifier &&
    existing.content.title === desired.title &&
    existing.content.body === desired.body &&
    scheduledTriggerTimestamp(existing) === desired.date.getTime()
  );
}

async function replanNutritionOverview({ backOff }: { backOff?: boolean }) {
  if (Platform.OS === 'web') {
    return;
  }

  const [isEnabled, isNotificationsEnabled, scheduled] = await Promise.all([
    SettingsService.getNotificationsNutritionOverview(),
    SettingsService.getNotifications(),
    Notifications.getAllScheduledNotificationsAsync(),
  ]);

  const existingOverview = (scheduled ?? []).filter(
    (notification) => notification.content.data?.type === NUTRITION_OVERVIEW_TYPE
  );

  if (!isEnabled || !isNotificationsEnabled || backOff) {
    if (existingOverview.length > 0) {
      await cancelScheduledWhere(() => true, existingOverview);
    }

    return;
  }

  const prefs = await loadNotificationPreferences();
  const now = new Date();
  const dates = planNutritionOverview(now, prefs);
  const today = localDayStartMs(now);
  const title = i18n.t('notifications.types.nutritionOverview.title');
  const genericBody = i18n.t('notifications.types.nutritionOverview.body');
  const hasToday = dates.some((date) => localDayStartMs(date) === today);
  const todayBody = hasToday ? await nutritionOverviewBody(now, prefs.lockScreenDetail) : null;

  const desired: DesiredOverviewNotification[] = dates.map((date) => {
    const dayKey = localDayStartMs(date);
    return {
      identifier: `${NUTRITION_OVERVIEW_TYPE}-${dayKey}`,
      date,
      title,
      body: dayKey === today && todayBody ? todayBody : genericBody,
    };
  });

  const desiredById = new Map(desired.map((item) => [item.identifier, item]));
  const existingById = new Map(
    existingOverview.map((notification) => [notification.identifier, notification])
  );
  const toCancel = existingOverview.filter((notification) => {
    const target = desiredById.get(notification.identifier);
    return !target || !isSameOverviewNotification(notification, target);
  });
  const cancelledIds = new Set(toCancel.map((notification) => notification.identifier));
  const toSchedule = desired.filter((item) => {
    if (cancelledIds.has(item.identifier)) {
      return true;
    }

    const existing = existingById.get(item.identifier);
    return !existing || !isSameOverviewNotification(existing, item);
  });

  if (toCancel.length > 0) {
    await cancelScheduledWhere(() => true, toCancel);
  }

  if (toSchedule.length > 0) {
    await Promise.all(
      toSchedule.map((item) =>
        Notifications.scheduleNotificationAsync({
          identifier: item.identifier,
          content: {
            title: item.title,
            body: item.body,
            data: { type: NUTRITION_OVERVIEW_TYPE, triggerAt: item.date.getTime() },
          },
          trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: item.date },
        })
      )
    );
  }
}

export class NutritionNotificationService {
  static scheduleNutritionOverview(options: { backOff?: boolean } = {}): Promise<void> {
    return overviewQueue.run(() => replanNutritionOverview(options));
  }

  static async scheduleCheckinNotifications(options: { focus?: TrackingFocus } = {}) {
    if (Platform.OS === 'web') {
      return;
    }

    const isNotificationsEnabled = await SettingsService.getNotifications();

    await NutritionNotificationService.scheduleWeeklyReviewNotification({ focus: options.focus });

    await cancelScheduledByType('nutrition-checkin');

    const focus = options.focus ?? (await SettingsService.get(SETTINGS.trackingFocus));
    if (
      !isNotificationsEnabled ||
      !tracksNutrition(focus) ||
      !(await SettingsService.get(SETTINGS.notificationsWeeklyReview))
    ) {
      return;
    }

    const todayDayStart = localDayStartMs(new Date());
    const thirtyDaysFromNow = localDayKeyPlusCalendarDaysFromNow(30);

    const checkins = await database
      .get<NutritionCheckin>('nutrition_checkins')
      .query(
        Q.or(Q.where('status', Q.eq('pending')), Q.where('status', Q.eq(null))),
        Q.where('checkin_date', Q.between(todayDayStart, thirtyDaysFromNow)),
        Q.where('deleted_at', Q.eq(null))
      )
      .fetch();

    const currentGoal = await NutritionGoalService.getCurrent();
    if (currentGoal?.targetMode === 'weekly') {
      return;
    }

    const prefs = await loadNotificationPreferences();
    for (const checkin of checkins) {
      if (currentGoal && checkin.nutritionGoalId !== currentGoal.id) {
        continue;
      }

      const date = new Date(checkin.checkinDate);
      date.setHours(8, 0, 0, 0);

      if (date.getTime() <= Date.now() || isSuppressed(date, prefs)) {
        continue;
      } else {
        await Notifications.scheduleNotificationAsync({
          content: {
            title: i18n.t('notifications.types.nutritionCheckin.title'),
            body: i18n.t('notifications.types.nutritionCheckin.body'),
            data: { type: 'nutrition-checkin', checkinId: checkin.id },
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DATE,
            date,
          },
        });
      }
    }
  }

  static async scheduleWeeklyReviewNotification(
    options: { focus?: TrackingFocus } = {}
  ): Promise<void> {
    if (Platform.OS === 'web') {
      return;
    }

    const [
      enabled,
      allowed,
      weekday,
      focus,
      scheduled,
      goal,
      intuitive,
      completedWorkouts,
      comeback,
    ] = await Promise.all([
      SettingsService.getNotifications(),
      SettingsService.get(SETTINGS.notificationsWeeklyReview),
      SettingsService.get(SETTINGS.reviewWeekday),
      options.focus ?? SettingsService.get(SETTINGS.trackingFocus),
      Notifications.getAllScheduledNotificationsAsync(),
      NutritionGoalService.getCurrent(),
      SettingsService.getIntuitiveEatingMode(),
      database
        .get('workout_logs')
        .query(Q.where('completed_at', Q.notEq(null)), Q.where('deleted_at', Q.eq(null)))
        .fetchCount(),
      SettingsService.get(SETTINGS.comebackState),
    ]);
    const period = weeklyReviewPeriod(new Date(), weekday);
    const reviews = await database
      .get<WeeklyReview>('weekly_reviews')
      .query(Q.where('period_end', period.end), Q.where('deleted_at', Q.eq(null)))
      .fetch();
    const halves = weeklyReviewHalves(focus, {
      everWorkout: completedWorkouts > 0,
      hasGoal: !!goal,
      intuitive,
    });
    const trainingDone = !halves.training || reviews.some((row) => !!row.trainingReviewedAt);
    const nutritionDone =
      !halves.nutrition ||
      reviews.some(
        (row) => (row.nutritionGoalId ?? null) === (goal?.id ?? null) && !!row.nutritionReviewedAt
      );
    const reviewed = trainingDone && nutritionDone;
    let date = new Date(reviewed ? period.next : period.end);
    date.setHours(8, 0, 0, 0);
    if (date.getTime() <= Date.now()) {
      date = new Date(period.next);
      date.setHours(8, 0, 0, 0);
    }

    const identifier = `weekly-review-${localDayStartMs(date)}`;
    const blocked =
      !enabled ||
      !allowed ||
      isComebackPaused(comeback) ||
      isSuppressed(date, await loadNotificationPreferences());
    await cancelScheduledWhere(
      (notification) =>
        notification.content.data?.type === 'weekly-review' &&
        (blocked || notification.identifier !== identifier),
      scheduled
    );

    if (blocked || scheduled.some((notification) => notification.identifier === identifier)) {
      return;
    }

    await Notifications.scheduleNotificationAsync({
      identifier,
      content: {
        title: i18n.t('weeklyReview.title'),
        body: i18n.t('weeklyReview.reminderBody'),
        data: { type: 'weekly-review', reviewDay: localDayStartMs(date) },
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date },
    });
  }
}
