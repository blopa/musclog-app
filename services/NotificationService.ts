import { Q } from '@nozbe/watermelondb';
import * as Notifications from 'expo-notifications';
import { AndroidImportance, AndroidNotificationVisibility } from 'expo-notifications';
import { AppState, Platform } from 'react-native';

import {
  GOAL_AT_RISK_NOTIFICATION_TYPE,
  NOTIFICATION_ACTIONS,
  NOTIFICATION_CATEGORIES,
  NOTIFICATION_CHANNELS,
  REST_TIMER_HEADS_UP_NOTIFICATION_ID,
  REST_TIMER_NOTIFICATION_ID,
  REST_TIMER_REPEAT_NOTIFICATION_ID,
  UNFINISHED_WORKOUT_NOTIFICATION_ID,
  WORK_TIMER_NOTIFICATION_ID,
} from '@/constants/notificationActions';
import { SETTINGS } from '@/constants/settingDefinitions';
import { database } from '@/database';
import type WorkoutLog from '@/database/models/WorkoutLog';
import WorkoutTemplate from '@/database/models/WorkoutTemplate';
import { WorkoutPlanRepository } from '@/database/repositories/WorkoutPlanRepository';
import { SettingsService } from '@/database/services/SettingsService';
import i18n from '@/lang/lang';
import {
  cancelScheduledByType,
  loadNotificationPreferences,
} from '@/services/notificationScheduling';
import { darkTheme } from '@/theme';
import { localDayStartMs } from '@/utils/calendarDate';
import {
  calendarWeekBounds,
  goalAtRiskFireDate,
  goalAtRiskRemaining,
  isSuppressed,
  planWorkoutReminders,
  REST_ADD_SECONDS,
  REST_HEADS_UP_MIN_GAP_SECONDS,
  REST_REPEAT_DELAY_SECONDS,
  SNOOZE_MINUTES,
  UNFINISHED_WORKOUT_DELAY_MINUTES,
} from '@/utils/notificationPolicy';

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

export class NotificationService {
  private static isConfigured = false;
  private static restTimerNotificationGeneration = 0;
  private static workTimerNotificationGeneration = 0;
  private static restTimerSchedulePromises = new Set<Promise<unknown>>();
  private static workTimerSchedulePromises = new Set<Promise<unknown>>();

  private static async scheduleRestTimerRequest(
    request: Parameters<typeof Notifications.scheduleNotificationAsync>[0]
  ) {
    const pending = Notifications.scheduleNotificationAsync(request);
    this.restTimerSchedulePromises.add(pending);
    try {
      await pending;
    } finally {
      this.restTimerSchedulePromises.delete(pending);
    }
  }

  private static async scheduleWorkTimerRequest(
    request: Parameters<typeof Notifications.scheduleNotificationAsync>[0]
  ) {
    const pending = Notifications.scheduleNotificationAsync(request);
    this.workTimerSchedulePromises.add(pending);
    try {
      await pending;
    } finally {
      this.workTimerSchedulePromises.delete(pending);
    }
  }

  private static restCueVisible = false;

  static setRestCueVisible(visible: boolean) {
    this.restCueVisible = visible;
  }

  private static async registerCategories() {
    await Notifications.setNotificationCategoryAsync(NOTIFICATION_CATEGORIES.restTimer, [
      {
        identifier: NOTIFICATION_ACTIONS.restAddTime,
        buttonTitle: i18n.t('notifications.actions.addRest', { seconds: REST_ADD_SECONDS }),
        options: { opensAppToForeground: false },
      },
      {
        identifier: NOTIFICATION_ACTIONS.restNextSet,
        buttonTitle: i18n.t('notifications.actions.nextSet'),
        options: { opensAppToForeground: true },
      },
    ]);
    await Notifications.setNotificationCategoryAsync(NOTIFICATION_CATEGORIES.workoutReminder, [
      {
        identifier: NOTIFICATION_ACTIONS.reminderSnooze,
        buttonTitle: i18n.t('notifications.actions.snooze'),
        options: { opensAppToForeground: false },
      },
    ]);
    await Notifications.setNotificationCategoryAsync(NOTIFICATION_CATEGORIES.cycleReminder, [
      {
        identifier: NOTIFICATION_ACTIONS.cycleSnooze,
        buttonTitle: i18n.t('notifications.actions.snooze'),
        options: { opensAppToForeground: false },
      },
    ]);
    await Notifications.setNotificationCategoryAsync(NOTIFICATION_CATEGORIES.cyclePill, [
      {
        identifier: NOTIFICATION_ACTIONS.pillDone,
        buttonTitle: i18n.t('notifications.actions.done'),
        options: { opensAppToForeground: false },
      },
      {
        identifier: NOTIFICATION_ACTIONS.pillLater,
        buttonTitle: i18n.t('notifications.actions.later'),
        options: { opensAppToForeground: false },
      },
      {
        identifier: NOTIFICATION_ACTIONS.pillSkip,
        buttonTitle: i18n.t('notifications.actions.skip'),
        options: { opensAppToForeground: false },
      },
    ]);
  }

  static async configure() {
    if (this.isConfigured || Platform.OS === 'web') {
      return;
    }

    Notifications.setNotificationHandler({
      handleNotification: async (notification) => {
        const id = notification.request.identifier;
        const isWorkoutUpdate = id === 'active-workout-notification';
        const isRestAlertOverVisibleTimer =
          this.restCueVisible &&
          AppState.currentState === 'active' &&
          (id === REST_TIMER_NOTIFICATION_ID ||
            id === REST_TIMER_REPEAT_NOTIFICATION_ID ||
            id === REST_TIMER_HEADS_UP_NOTIFICATION_ID ||
            id === WORK_TIMER_NOTIFICATION_ID);
        const quiet = isWorkoutUpdate || isRestAlertOverVisibleTimer;
        return {
          shouldShowAlert: !quiet,
          shouldPlaySound: !quiet && !(id === REST_TIMER_HEADS_UP_NOTIFICATION_ID),
          shouldSetBadge: false,
          shouldShowBanner: !quiet,
          shouldShowList: !isRestAlertOverVisibleTimer,
        };
      },
    });

    if (Platform.OS === 'android') {
      // Always the dark theme's color: Android fixes a channel's lightColor at creation, so
      // it can never follow the theme, and reading the preference here would touch the
      // database before it is ready (configure() runs ahead of waitForDbReady()).
      await Notifications.setNotificationChannelAsync(NOTIFICATION_CHANNELS.default, {
        name: i18n.t('notifications.channels.default'),
        importance: AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: darkTheme.colors.status.error,
      });

      await Notifications.setNotificationChannelAsync(NOTIFICATION_CHANNELS.cycle, {
        name: i18n.t('notifications.channels.cycle'),
        importance: AndroidImportance.DEFAULT,
        lockscreenVisibility: AndroidNotificationVisibility.PRIVATE,
      });

      await Notifications.setNotificationChannelAsync(NOTIFICATION_CHANNELS.activeWorkout, {
        name: i18n.t('notifications.channels.activeWorkout'),
        importance: AndroidImportance.LOW,
        lockscreenVisibility: AndroidNotificationVisibility.PUBLIC,
      });

      await Notifications.setNotificationChannelAsync(NOTIFICATION_CHANNELS.restTimer, {
        name: i18n.t('notifications.channels.restTimer'),
        importance: AndroidImportance.MAX,
        vibrationPattern: [0, 300, 150, 300],
        lockscreenVisibility: AndroidNotificationVisibility.PRIVATE,
      });

      await Notifications.setNotificationChannelAsync(NOTIFICATION_CHANNELS.restTimerQuiet, {
        name: i18n.t('notifications.channels.restTimerQuiet'),
        importance: AndroidImportance.HIGH,
        sound: null,
        vibrationPattern: [0, 300, 150, 300],
        lockscreenVisibility: AndroidNotificationVisibility.PRIVATE,
      });

      await Notifications.setNotificationChannelAsync(NOTIFICATION_CHANNELS.workoutReminders, {
        name: i18n.t('notifications.channels.workoutReminders'),
        importance: AndroidImportance.DEFAULT,
        lockscreenVisibility: AndroidNotificationVisibility.PRIVATE,
      });
    }

    await this.registerCategories();

    this.isConfigured = true;
  }

  static async requestPermissions() {
    if (Platform.OS === 'web') {
      return false;
    }

    const permissions = (await Notifications.getPermissionsAsync()) as {
      status: Notifications.PermissionStatus;
    };
    let finalStatus = permissions.status;
    if (finalStatus !== 'granted') {
      const requestResult = (await Notifications.requestPermissionsAsync()) as {
        status: Notifications.PermissionStatus;
      };
      finalStatus = requestResult.status;
    }

    return finalStatus === 'granted';
  }

  static async scheduleNotification(
    title: string,
    body: string,
    trigger: Notifications.NotificationTriggerInput,
    data: Record<string, unknown> = {},
    channelId: string = 'default'
  ) {
    if (Platform.OS === 'web') {
      return null;
    }

    const isNotificationsEnabled = await SettingsService.getNotifications();
    if (!isNotificationsEnabled) {
      return null;
    }

    return await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        data,
        ...Platform.select({
          android: {
            channelId,
          },
        }),
      },
      trigger: withAndroidChannel(trigger, channelId),
    });
  }

  static async cancelAllNotifications() {
    if (Platform.OS === 'web') {
      return;
    }

    await Notifications.cancelAllScheduledNotificationsAsync();
  }

  static async cancelNotification(notificationId: string) {
    if (Platform.OS === 'web') {
      return;
    }

    await Notifications.cancelScheduledNotificationAsync(notificationId);
  }

  static async updateActiveWorkoutNotification(
    workoutName: string,
    totalTime: string,
    currentExercise?: string,
    workoutLogId?: string
  ) {
    if (Platform.OS === 'web') {
      return;
    }

    const isEnabled = await SettingsService.getNotificationsActiveWorkout();
    const isNotificationsEnabled = await SettingsService.getNotifications();
    if (!isEnabled || !isNotificationsEnabled) {
      return;
    }

    const { lockScreenDetail } = await loadNotificationPreferences();
    const isMinimal = lockScreenDetail === 'minimal';
    const title = isMinimal
      ? i18n.t('notifications.types.activeWorkout.titleMinimal')
      : i18n.t('notifications.types.activeWorkout.title', { workoutName });
    const body =
      currentExercise && !isMinimal
        ? i18n.t('notifications.types.activeWorkout.body', { totalTime, currentExercise })
        : i18n.t('notifications.types.activeWorkout.bodyNoExercise', { totalTime });

    const NOTIFICATION_ID = 'active-workout-notification';

    await Notifications.scheduleNotificationAsync({
      identifier: NOTIFICATION_ID,
      content: {
        title,
        body,
        data: { type: 'active-workout', workoutLogId },
        sticky: true,
        ...Platform.select({
          android: {
            channelId: 'workout-active',
            autoDismiss: false,
          },
          ios: {
            interruptionLevel: 'timeSensitive',
          },
        }),
      } as Notifications.NotificationContentInput,
      trigger: Platform.select<Notifications.NotificationTriggerInput>({
        android: { channelId: 'workout-active' },
        default: null,
      }),
    });
  }

  static async dismissActiveWorkoutNotification() {
    if (Platform.OS === 'web') {
      return;
    }

    await Notifications.dismissNotificationAsync('active-workout-notification');
  }

  static async testNotification(
    title: string,
    body: string,
    data: Record<string, unknown> = {},
    channelId: string = 'default'
  ) {
    if (Platform.OS === 'web') {
      console.log('[Test Notification]', title, body);
      return null;
    }

    await this.configure();

    const hasPermission = await this.requestPermissions();
    if (!hasPermission) {
      console.warn('[NotificationService] Permissions not granted for test notification');
      return null;
    }

    return await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        data,
        ...Platform.select({
          android: {
            channelId,
          },
        }),
      },
      trigger: Platform.select<Notifications.NotificationTriggerInput>({
        android: { channelId },
        default: null,
      }),
    });
  }

  static async testActiveWorkoutNotification(
    workoutName: string,
    totalTime: string,
    currentExercise?: string
  ) {
    if (Platform.OS === 'web') {
      console.log('[Test Active Workout Notification]', workoutName, totalTime, currentExercise);
      return;
    }

    await this.configure();

    const hasPermission = await this.requestPermissions();
    if (!hasPermission) {
      console.warn('[NotificationService] Permissions not granted for test notification');
      return;
    }

    const title = i18n.t('notifications.types.activeWorkout.title', { workoutName });
    const body = currentExercise
      ? i18n.t('notifications.types.activeWorkout.body', { totalTime, currentExercise })
      : i18n.t('notifications.types.activeWorkout.bodyNoExercise', { totalTime });

    const NOTIFICATION_ID = 'active-workout-notification';

    await Notifications.scheduleNotificationAsync({
      identifier: NOTIFICATION_ID,
      content: {
        title,
        body,
        sticky: true,
        ...Platform.select({
          android: {
            channelId: 'workout-active',
            autoDismiss: false,
          },
          ios: {
            interruptionLevel: 'timeSensitive',
          },
        }),
      } as Notifications.NotificationContentInput,
      trigger: Platform.select<Notifications.NotificationTriggerInput>({
        android: { channelId: 'workout-active' },
        default: null,
      }),
    });
  }

  static async scheduleWorkoutReminders(options: { backOff?: boolean } = {}) {
    if (Platform.OS === 'web') {
      return;
    }

    const isEnabled = await SettingsService.getNotificationsWorkoutReminders();
    const isNotificationsEnabled = await SettingsService.getNotifications();

    await cancelScheduledByType('workout-reminder');

    if (!isEnabled || !isNotificationsEnabled || options.backOff) {
      return;
    }

    const prefs = await loadNotificationPreferences();
    const resolvedSchedules = await WorkoutPlanRepository.getResolvedSchedules();
    const templateIds = [...new Set(resolvedSchedules.map((schedule) => schedule.templateId))];
    const templates =
      templateIds.length > 0
        ? await database
            .get<WorkoutTemplate>('workout_templates')
            .query(Q.where('id', Q.oneOf(templateIds)), Q.where('deleted_at', Q.eq(null)))
            .fetch()
        : [];
    const templatesById = new Map(templates.map((template) => [template.id, template]));
    const completedToday = await this.getTemplateIdsCompletedToday();

    const planned = planWorkoutReminders({
      now: new Date(),
      sources: resolvedSchedules.filter((schedule) => {
        const template = templatesById.get(schedule.templateId);
        return template && !template.deletedAt && !template.isArchived;
      }),
      prefs,
      completedTemplateIdsToday: completedToday,
    });

    await Promise.all(
      planned.flatMap((reminder) => {
        const template = templatesById.get(reminder.templateId);
        if (!template) {
          return [];
        }

        return Notifications.scheduleNotificationAsync({
          content: {
            title: i18n.t('notifications.types.workoutReminderMorning.title'),
            body: i18n.t('notifications.types.workoutReminderMorning.body', {
              workoutName: template.name,
            }),
            categoryIdentifier: NOTIFICATION_CATEGORIES.workoutReminder,
            data: {
              type: 'workout-reminder',
              templateId: template.id,
              planId: reminder.planId,
              dayIndex: reminder.dayIndex,
              reminderTime: reminder.reminderTime,
              leadMinutes: prefs.reminderLeadMinutes,
              fromPlan: reminder.planId != null,
            },
            ...Platform.select({
              android: { channelId: NOTIFICATION_CHANNELS.workoutReminders },
            }),
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DATE,
            date: reminder.date,
            ...Platform.select({
              android: { channelId: NOTIFICATION_CHANNELS.workoutReminders },
            }),
          },
        });
      })
    );
  }

  private static async getTemplateIdsCompletedToday(): Promise<Set<string>> {
    try {
      const start = localDayStartMs(new Date());
      const logs = await database
        .get<WorkoutLog>('workout_logs')
        .query(Q.where('completed_at', Q.gte(start)), Q.where('deleted_at', Q.eq(null)))
        .fetch();

      return new Set(
        logs.map((log) => log.templateId).filter((id): id is string => typeof id === 'string')
      );
    } catch {
      return new Set();
    }
  }

  static async scheduleRestTimerNotification(restSeconds: number, workoutLogId?: string | null) {
    if (Platform.OS === 'web') {
      return;
    }

    const generation = ++this.restTimerNotificationGeneration;

    const isEnabled = await SettingsService.getNotificationsRestTimer();
    const isNotificationsEnabled = await SettingsService.getNotifications();
    if (
      generation !== this.restTimerNotificationGeneration ||
      !isEnabled ||
      !isNotificationsEnabled
    ) {
      return;
    }

    await this.cancelRestTimerNotifications();

    const [prefs, withSound, headsUpSeconds] = await Promise.all([
      loadNotificationPreferences(),
      SettingsService.get(SETTINGS.restAlertSound).then((sound) => sound === 'on'),
      SettingsService.get(SETTINGS.restHeadsUpSeconds),
    ]);
    if (generation !== this.restTimerNotificationGeneration) {
      return;
    }
    const restChannelId = withSound
      ? NOTIFICATION_CHANNELS.restTimer
      : NOTIFICATION_CHANNELS.restTimerQuiet;
    const content = {
      title: i18n.t('notifications.types.restTimerAlert.title'),
      body: i18n.t('notifications.types.restTimerAlert.body'),
      categoryIdentifier: NOTIFICATION_CATEGORIES.restTimer,
      data: { type: 'rest-timer-alert', workoutLogId: workoutLogId ?? undefined },
      sound: withSound,
      ...Platform.select({
        // Android fixes a channel's sound at creation, so "no chime" is a different channel.
        android: {
          channelId: restChannelId,
        },
        ios: { interruptionLevel: 'timeSensitive' as const },
      }),
    };

    if (generation !== this.restTimerNotificationGeneration) return;
    await this.scheduleRestTimerRequest({
      identifier: REST_TIMER_NOTIFICATION_ID,
      content,
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: restSeconds,
        ...Platform.select({ android: { channelId: restChannelId } }),
      },
    });

    if (headsUpSeconds > 0 && restSeconds > headsUpSeconds + REST_HEADS_UP_MIN_GAP_SECONDS) {
      if (generation !== this.restTimerNotificationGeneration) return;
      await this.scheduleRestTimerRequest({
        identifier: REST_TIMER_HEADS_UP_NOTIFICATION_ID,
        content: {
          title: i18n.t('notifications.types.restTimerHeadsUp.title'),
          body: i18n.t('notifications.types.restTimerHeadsUp.body', { seconds: headsUpSeconds }),
          data: { type: 'rest-timer-alert', workoutLogId: workoutLogId ?? undefined },
          sound: false,
          ...Platform.select({
            android: { channelId: NOTIFICATION_CHANNELS.restTimerQuiet },
          }),
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
          seconds: restSeconds - headsUpSeconds,
          ...Platform.select({
            android: { channelId: NOTIFICATION_CHANNELS.restTimerQuiet },
          }),
        },
      });
    }

    if (prefs.restTimerRepeat) {
      if (generation !== this.restTimerNotificationGeneration) return;
      await this.scheduleRestTimerRequest({
        identifier: REST_TIMER_REPEAT_NOTIFICATION_ID,
        content,
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
          seconds: restSeconds + REST_REPEAT_DELAY_SECONDS,
          ...Platform.select({ android: { channelId: restChannelId } }),
        },
      });
    }
  }

  static async scheduleWorkTimerNotification(seconds: number) {
    if (Platform.OS === 'web') {
      return;
    }

    const generation = ++this.workTimerNotificationGeneration;

    const [isEnabled, isNotificationsEnabled, withSound] = await Promise.all([
      SettingsService.getNotificationsRestTimer(),
      SettingsService.getNotifications(),
      SettingsService.get(SETTINGS.restAlertSound).then((sound) => sound === 'on'),
    ]);
    if (
      generation !== this.workTimerNotificationGeneration ||
      !isEnabled ||
      !isNotificationsEnabled
    ) {
      return;
    }

    await this.cancelWorkTimerNotifications();
    if (generation !== this.workTimerNotificationGeneration) return;
    const workChannelId = withSound
      ? NOTIFICATION_CHANNELS.restTimer
      : NOTIFICATION_CHANNELS.restTimerQuiet;
    await this.scheduleWorkTimerRequest({
      identifier: WORK_TIMER_NOTIFICATION_ID,
      content: {
        title: i18n.t('notifications.types.workTimerAlert.title'),
        body: i18n.t('notifications.types.workTimerAlert.body'),
        data: { type: 'rest-timer-alert' },
        sound: withSound,
        ...Platform.select({
          android: {
            channelId: workChannelId,
          },
          ios: { interruptionLevel: 'timeSensitive' as const },
        }),
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds,
        ...Platform.select({ android: { channelId: workChannelId } }),
      },
    });
  }

  static async cancelWorkTimerNotification() {
    if (Platform.OS === 'web') {
      return;
    }

    this.workTimerNotificationGeneration += 1;
    await this.cancelWorkTimerNotifications();
  }

  private static async cancelWorkTimerNotifications() {
    await Promise.all(
      [...this.workTimerSchedulePromises].map((pending) => pending.catch(() => {}))
    );
    await Notifications.cancelScheduledNotificationAsync(WORK_TIMER_NOTIFICATION_ID).catch(
      () => {}
    );
  }

  static async cancelRestTimerNotification() {
    if (Platform.OS === 'web') {
      return;
    }

    this.restTimerNotificationGeneration += 1;
    await this.cancelRestTimerNotifications();
  }

  private static async cancelRestTimerNotifications() {
    await Promise.all(
      [...this.restTimerSchedulePromises].map((pending) => pending.catch(() => {}))
    );
    await Promise.all([
      Notifications.cancelScheduledNotificationAsync(REST_TIMER_NOTIFICATION_ID).catch(() => {}),
      Notifications.cancelScheduledNotificationAsync(REST_TIMER_HEADS_UP_NOTIFICATION_ID).catch(
        () => {}
      ),
      Notifications.cancelScheduledNotificationAsync(REST_TIMER_REPEAT_NOTIFICATION_ID).catch(
        () => {}
      ),
    ]);
  }

  static async extendRestFromNotification(workoutLogId?: string | null) {
    await this.scheduleRestTimerNotification(REST_ADD_SECONDS, workoutLogId);
    if (workoutLogId) {
      const { setRestTimerEndAt } = await import('@/utils/activeWorkoutStorage');
      await setRestTimerEndAt(workoutLogId, Date.now() + REST_ADD_SECONDS * 1000);
    }
  }

  static async snoozeReminder(content: Notifications.NotificationContent) {
    if (Platform.OS === 'web') {
      return;
    }

    await Notifications.scheduleNotificationAsync({
      content: {
        title: content.title ?? '',
        body: content.body ?? '',
        data: content.data,
        categoryIdentifier: NOTIFICATION_CATEGORIES.workoutReminder,
        ...Platform.select({
          android: { channelId: NOTIFICATION_CHANNELS.workoutReminders },
        }),
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: SNOOZE_MINUTES * 60,
        ...Platform.select({
          android: { channelId: NOTIFICATION_CHANNELS.workoutReminders },
        }),
      },
    });
  }

  static async scheduleUnfinishedWorkoutReminder(workoutName: string) {
    if (Platform.OS === 'web') {
      return;
    }

    const [isNotificationsEnabled, prefs] = await Promise.all([
      SettingsService.getNotifications(),
      loadNotificationPreferences(),
    ]);
    await this.cancelUnfinishedWorkoutReminder();
    if (!isNotificationsEnabled || !prefs.unfinishedWorkout) {
      return;
    }

    await Notifications.scheduleNotificationAsync({
      identifier: UNFINISHED_WORKOUT_NOTIFICATION_ID,
      content: {
        title: i18n.t('notifications.types.unfinishedWorkout.title'),
        body: i18n.t('notifications.types.unfinishedWorkout.body', { workoutName }),
        data: { type: 'unfinished-workout' },
        ...Platform.select({
          android: { channelId: NOTIFICATION_CHANNELS.workoutReminders },
        }),
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: UNFINISHED_WORKOUT_DELAY_MINUTES * 60,
        ...Platform.select({
          android: { channelId: NOTIFICATION_CHANNELS.workoutReminders },
        }),
      },
    });
  }

  static async cancelUnfinishedWorkoutReminder() {
    if (Platform.OS === 'web') {
      return;
    }

    await Notifications.cancelScheduledNotificationAsync(UNFINISHED_WORKOUT_NOTIFICATION_ID).catch(
      () => {}
    );
  }

  static async scheduleGoalAtRiskReminder(options: { backOff?: boolean } = {}) {
    if (Platform.OS === 'web') {
      return;
    }

    await cancelScheduledByType(GOAL_AT_RISK_NOTIFICATION_TYPE);

    const [isNotificationsEnabled, prefs] = await Promise.all([
      SettingsService.getNotifications(),
      loadNotificationPreferences(),
    ]);
    if (
      !isNotificationsEnabled ||
      !prefs.goalAtRisk ||
      prefs.accountability === 'flexible' ||
      options.backOff
    ) {
      return;
    }

    const now = new Date();
    const week = calendarWeekBounds(now);
    const [{ ExerciseGoalService }, { WorkoutService }] = await Promise.all([
      import('@/database/services/ExerciseGoalService'),
      import('@/database/services/WorkoutService'),
    ]);
    const goal = await ExerciseGoalService.getActiveConsistencyGoal();
    const done = await WorkoutService.getCompletedWorkoutCount({
      startDate: week.start.getTime(),
      endDate: now.getTime(),
    });
    const remaining = goalAtRiskRemaining({
      goalPerWeek: goal?.targetSessionsPerWeek ?? null,
      doneThisWeek: done,
      daysLeft: week.daysLeft,
    });
    const date = remaining === null ? null : goalAtRiskFireDate(now, week.end);
    if (remaining === null || !date || isSuppressed(date, prefs)) {
      return;
    }

    await Notifications.scheduleNotificationAsync({
      content: {
        title: i18n.t('notifications.types.goalAtRisk.title'),
        body: i18n.t('notifications.types.goalAtRisk.body', { count: remaining }),
        data: { type: GOAL_AT_RISK_NOTIFICATION_TYPE },
        ...Platform.select({
          android: { channelId: NOTIFICATION_CHANNELS.workoutReminders },
        }),
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date,
        ...Platform.select({
          android: { channelId: NOTIFICATION_CHANNELS.workoutReminders },
        }),
      },
    });
  }

  static async getDeliveryStatus(): Promise<{
    permission: Notifications.PermissionStatus | 'unsupported';
    pending: number;
  }> {
    if (Platform.OS === 'web') {
      return { permission: 'unsupported', pending: 0 };
    }

    const [permissions, scheduled] = await Promise.all([
      Notifications.getPermissionsAsync() as Promise<{ status: Notifications.PermissionStatus }>,
      Notifications.getAllScheduledNotificationsAsync(),
    ]);

    return { permission: permissions.status, pending: scheduled.length };
  }

  static async scheduleWorkoutDurationWarning(startedAt: number) {
    if (Platform.OS === 'web') {
      return;
    }

    const isEnabled = await SettingsService.getNotificationsWorkoutDuration();
    const isNotificationsEnabled = await SettingsService.getNotifications();
    if (!isEnabled || !isNotificationsEnabled) {
      return;
    }

    await Notifications.cancelScheduledNotificationAsync('workout-duration-warning').catch(
      () => {}
    );

    const FIVE_HOURS_MS = 5 * 60 * 60 * 1000;
    const secondsUntilFire = Math.floor((startedAt + FIVE_HOURS_MS - Date.now()) / 1000);

    if (secondsUntilFire <= 0) {
      return;
    }

    await Notifications.scheduleNotificationAsync({
      identifier: 'workout-duration-warning',
      content: {
        title: i18n.t('notifications.types.workoutDurationWarning.title'),
        body: i18n.t('notifications.types.workoutDurationWarning.body'),
        data: { type: 'workout-duration-warning' },
        ...Platform.select({
          android: { channelId: NOTIFICATION_CHANNELS.default },
        }),
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: secondsUntilFire,
        ...Platform.select({
          android: { channelId: NOTIFICATION_CHANNELS.default },
        }),
      },
    });
  }

  static async cancelWorkoutDurationWarning() {
    if (Platform.OS === 'web') {
      return;
    }

    await Notifications.cancelScheduledNotificationAsync('workout-duration-warning').catch(
      () => {}
    );
  }

  static async testRestTimerNotification(delaySeconds = 5) {
    if (Platform.OS === 'web') {
      console.log('[Test Rest Timer Notification]');
      return null;
    }

    await this.configure();
    const hasPermission = await this.requestPermissions();
    if (!hasPermission) {
      console.warn('[NotificationService] Permissions not granted for test notification');
      return null;
    }

    await this.cancelRestTimerNotification();

    return await Notifications.scheduleNotificationAsync({
      identifier: REST_TIMER_NOTIFICATION_ID,
      content: {
        categoryIdentifier: NOTIFICATION_CATEGORIES.restTimer,
        title: i18n.t('notifications.types.restTimerAlert.title'),
        body: i18n.t('notifications.types.restTimerAlert.body'),
        data: { type: 'rest-timer-alert' },
        ...Platform.select({ android: { channelId: NOTIFICATION_CHANNELS.restTimer } }),
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: delaySeconds,
        ...Platform.select({ android: { channelId: NOTIFICATION_CHANNELS.restTimer } }),
      },
    });
  }

  static async testWorkoutDurationWarning(delaySeconds = 5) {
    if (Platform.OS === 'web') {
      console.log('[Test Workout Duration Warning]');
      return null;
    }

    await this.configure();
    const hasPermission = await this.requestPermissions();
    if (!hasPermission) {
      console.warn('[NotificationService] Permissions not granted for test notification');
      return null;
    }

    await Notifications.cancelScheduledNotificationAsync('workout-duration-warning').catch(
      () => {}
    );

    return await Notifications.scheduleNotificationAsync({
      identifier: 'workout-duration-warning',
      content: {
        title: i18n.t('notifications.types.workoutDurationWarning.title'),
        body: i18n.t('notifications.types.workoutDurationWarning.body'),
        data: { type: 'workout-duration-warning' },
        ...Platform.select({ android: { channelId: 'default' } }),
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: delaySeconds,
        ...Platform.select({ android: { channelId: 'default' } }),
      },
    });
  }
}
