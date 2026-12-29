import {
  Activity,
  Apple,
  BarChart3,
  Bell,
  BellRing,
  Calendar,
  Clock,
  Dumbbell,
  Flag,
  MoonStar,
  Repeat,
  Target,
  Timer,
} from 'lucide-react-native';
import { Button } from 'platework/src/components/Button';
import { SegmentedControl } from 'platework/src/components/SegmentedControl';
import { ToggleInput } from 'platework/src/components/ToggleInput';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, Text, View } from 'react-native';

import { tracksNutrition, tracksWorkouts } from '@/constants/trackingFocus';
import { useDebouncedSettings } from '@/hooks/useDebouncedSettings';
import { useNotificationDelivery } from '@/hooks/useNotificationDelivery';
import { type PauseChoice, useNotificationPreferences } from '@/hooks/useNotificationPreferences';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import { refreshAllNotifications } from '@/services/notificationRefresh';
import { NotificationService } from '@/services/NotificationService';
import { inBackground } from '@/utils/inBackground';
import {
  ACCOUNTABILITY_STYLES,
  type AccountabilityStyle,
  ACTIVE_WORKOUT_UPDATE_SECONDS,
  type ActiveWorkoutUpdateSeconds,
  formatClockTime,
  LOCK_SCREEN_DETAILS,
  type LockScreenDetail,
  parseClockTime,
  REMINDER_LEAD_MINUTES,
} from '@/utils/notificationPolicy';

import { FullScreenModal } from './FullScreenModal';
import { TimePickerInput } from './TimePickerInput';
import { TimePickerModal } from './TimePickerModal';

function clockToDate(value: string): Date {
  const parsed = parseClockTime(value) ?? { hours: 0, minutes: 0 };
  const date = new Date();
  date.setHours(parsed.hours, parsed.minutes, 0, 0);
  return date;
}

type NotificationsSettingsModalProps = {
  visible: boolean;
  onClose: () => void;
};

export function NotificationsSettingsModal({ visible, onClose }: NotificationsSettingsModalProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { trackingFocus } = useSettings();

  const {
    notifications,
    notificationsWorkoutReminders,
    notificationsActiveWorkout,
    notificationsNutritionOverview,
    notificationsMenstrualCycle,
    notificationsRestTimer,
    notificationsWorkoutDuration,
    flushAllPendingChanges,
    handleChange,
  } = useDebouncedSettings(500);

  const { prefs, update, pauseChoice, setPause, weeklyReview, updateWeeklyReview } =
    useNotificationPreferences(visible);
  const [timePicker, setTimePicker] = useState<'start' | 'end' | null>(null);
  const { delivery, needsExactAlarms, requestAccess } = useNotificationDelivery(visible);

  const enableAlerts = (
    value: boolean,
    handler: (value: boolean) => void,
    { onTime = false }: { onTime?: boolean } = {}
  ) => {
    handler(value);
    if (value) {
      inBackground(requestAccess({ onTime }), 'NotificationsSettingsModal.requestAccess');
    }
  };

  useEffect(() => {
    if (visible) {
      return;
    }

    inBackground(flushAllPendingChanges(), 'NotificationsSettingsModal.flushAllPendingChanges');
    inBackground(refreshAllNotifications(), 'NotificationsSettingsModal.refreshNotifications');
  }, [visible, flushAllPendingChanges]);

  const icon = (Icon: typeof Bell, tint: string, background: string) => (
    <View
      className="h-10 w-10 items-center justify-center rounded-control"
      style={{ backgroundColor: background }}
    >
      <Icon size={theme.iconSize.xl} color={tint} />
    </View>
  );
  const warn = [theme.colors.status.warning, theme.colors.tint.warning10] as const;
  const info = [theme.colors.status.info, theme.colors.tint.info20] as const;
  const good = [theme.colors.status.success, theme.colors.tint.success20] as const;

  const withPermission = (action: (value: boolean) => void) => (value: boolean) =>
    enableAlerts(value, action);

  const sessionItems = [
    {
      key: 'restTimer',
      label: t('settings.notificationsSettings.restTimer'),
      subtitle: t('settings.notificationsSettings.restTimerSubtitle'),
      icon: icon(Timer, ...warn),
      value: notificationsRestTimer,
      onValueChange: (value: boolean) =>
        enableAlerts(value, handleChange.bind(null, 'notificationsRestTimer'), { onTime: true }),
    },
    {
      key: 'restTimerRepeat',
      label: t('settings.notificationsSettings.restTimerRepeat'),
      subtitle: t('settings.notificationsSettings.restTimerRepeatSubtitle'),
      icon: icon(Repeat, ...warn),
      value: prefs.restTimerRepeat,
      onValueChange: (value: boolean) => void update({ restTimerRepeat: value }),
    },
    {
      key: 'activeWorkout',
      label: t('settings.notificationsSettings.activeWorkout'),
      subtitle: t('settings.notificationsSettings.activeWorkoutSubtitle'),
      icon: icon(Activity, ...warn),
      value: notificationsActiveWorkout,
      onValueChange: (value: boolean) =>
        enableAlerts(value, handleChange.bind(null, 'notificationsActiveWorkout')),
    },
    {
      key: 'unfinishedWorkout',
      label: t('settings.notificationsSettings.unfinishedWorkout'),
      subtitle: t('settings.notificationsSettings.unfinishedWorkoutSubtitle'),
      icon: icon(Flag, ...info),
      value: prefs.unfinishedWorkout,
      onValueChange: withPermission((value) => void update({ unfinishedWorkout: value })),
    },
    {
      key: 'workoutDuration',
      label: t('settings.notificationsSettings.workoutDuration'),
      subtitle: t('settings.notificationsSettings.workoutDurationSubtitle'),
      icon: icon(Clock, ...info),
      value: notificationsWorkoutDuration,
      onValueChange: (value: boolean) =>
        enableAlerts(value, handleChange.bind(null, 'notificationsWorkoutDuration')),
    },
  ];

  const planItems = [
    {
      key: 'workoutReminders',
      label: t('settings.notificationsSettings.workoutReminders'),
      subtitle: t('settings.notificationsSettings.workoutRemindersSubtitle'),
      icon: icon(Dumbbell, ...info),
      value: notificationsWorkoutReminders,
      onValueChange: (value: boolean) =>
        enableAlerts(value, handleChange.bind(null, 'notificationsWorkoutReminders')),
    },
    {
      key: 'goalAtRisk',
      label: t('settings.notificationsSettings.goalAtRisk'),
      subtitle: t('settings.notificationsSettings.goalAtRiskSubtitle'),
      icon: icon(Target, ...info),
      value: prefs.goalAtRisk,
      onValueChange: withPermission((value) => void update({ goalAtRisk: value })),
    },
  ];

  const reportItems = [
    {
      key: 'weeklyReview',
      label: t('settings.notificationsSettings.weeklyReview'),
      subtitle: t('settings.notificationsSettings.weeklyReviewSubtitle'),
      icon: icon(BarChart3, ...good),
      value: weeklyReview,
      onValueChange: withPermission((value) => void updateWeeklyReview(value)),
    },
    ...(tracksNutrition(trackingFocus)
      ? [
          {
            key: 'nutritionOverview',
            label: t('settings.notificationsSettings.nutritionOverview'),
            subtitle: t('settings.notificationsSettings.nutritionOverviewSubtitle'),
            icon: icon(Apple, ...good),
            value: notificationsNutritionOverview,
            onValueChange: (value: boolean) =>
              enableAlerts(value, handleChange.bind(null, 'notificationsNutritionOverview')),
          },
        ]
      : []),
    {
      key: 'menstrualCycle',
      label: t('settings.notificationsSettings.menstrualCycle'),
      subtitle: t('settings.notificationsSettings.menstrualCycleSubtitle'),
      icon: icon(Calendar, theme.colors.status.purple, theme.colors.tint.purple20),
      value: notificationsMenstrualCycle,
      onValueChange: (value: boolean) =>
        enableAlerts(value, handleChange.bind(null, 'notificationsMenstrualCycle')),
    },
  ];

  const quietItems = [
    {
      key: 'quietHours',
      label: t('settings.notificationsSettings.quietHours'),
      subtitle: t('settings.notificationsSettings.quietHoursSubtitle'),
      icon: icon(MoonStar, theme.colors.status.purple, theme.colors.tint.purple20),
      value: prefs.quietHoursEnabled,
      onValueChange: (value: boolean) => void update({ quietHoursEnabled: value }),
    },
  ];

  const sectionTitle = (title: string, hint?: string) => (
    <View className="gap-1 px-8">
      <Text className="text-xs font-semibold" style={{ color: theme.colors.text.secondary }}>
        {title}
      </Text>
      {hint ? (
        <Text className="text-xs" style={{ color: theme.colors.text.secondary }}>
          {hint}
        </Text>
      ) : null}
    </View>
  );

  const mainItem = [
    {
      key: 'notifications',
      label: t('settings.notificationsSettings.mainToggle'),
      subtitle: t('settings.notificationsSettings.mainToggleSubtitle'),
      icon: (
        <View
          className="h-10 w-10 items-center justify-center rounded-control"
          style={{ backgroundColor: theme.colors.tint.primary20 }}
        >
          <Bell size={theme.iconSize.xl} color={theme.colors.accent.primary} />
        </View>
      ),
      value: notifications,
      onValueChange: async (value: boolean) => {
        handleChange('notifications', value);
        if (value) {
          await NotificationService.requestPermissions();
        }
      },
    },
  ];

  return (
    <FullScreenModal
      visible={visible}
      onClose={onClose}
      title={t('settings.notificationsSettings.title')}
    >
      <View className="gap-8 py-6">
        <View className="px-4">
          <ToggleInput items={mainItem} />
        </View>
        {notifications ? (
          <>
            {trackingFocus !== 'both' ? (
              <Text className="px-8 text-xs" style={{ color: theme.colors.text.secondary }}>
                {t(
                  trackingFocus === 'nutrition'
                    ? 'settings.notificationsSettings.hiddenByFocus.nutrition'
                    : 'settings.notificationsSettings.hiddenByFocus.workout'
                )}
              </Text>
            ) : null}
            <View className="gap-4">
              {sectionTitle(t('settings.notificationsSettings.sections.session'))}
              <View className="px-4">
                <ToggleInput items={sessionItems} />
              </View>
              {notificationsActiveWorkout ? (
                <View className="gap-2 px-4">
                  <Text className="px-4 text-sm" style={{ color: theme.colors.text.secondary }}>
                    {t('settings.notificationsSettings.updateInterval')}
                  </Text>
                  <SegmentedControl
                    variant="pill"
                    fullWidth
                    value={String(prefs.activeWorkoutUpdateSeconds)}
                    onValueChange={(value) =>
                      void update({
                        activeWorkoutUpdateSeconds: Number(value) as ActiveWorkoutUpdateSeconds,
                      })
                    }
                    options={ACTIVE_WORKOUT_UPDATE_SECONDS.map((seconds) => ({
                      value: String(seconds),
                      label: t('settings.notificationsSettings.updateIntervalOption', { seconds }),
                    }))}
                  />
                </View>
              ) : null}
              <View className="gap-2 px-4">
                <Text className="px-4 text-sm" style={{ color: theme.colors.text.secondary }}>
                  {t('settings.notificationsSettings.lockScreen')}
                </Text>
                <SegmentedControl
                  variant="pill"
                  fullWidth
                  value={prefs.lockScreenDetail}
                  onValueChange={(value) =>
                    void update({ lockScreenDetail: value as LockScreenDetail })
                  }
                  options={LOCK_SCREEN_DETAILS.map((value) => ({
                    value,
                    label: t(`settings.notificationsSettings.lockScreenOptions.${value}`),
                  }))}
                />
              </View>
            </View>

            {tracksWorkouts(trackingFocus) ? (
              <View className="gap-4">
                {sectionTitle(t('settings.notificationsSettings.sections.plan'))}
                <View className="gap-2 px-4">
                  <SegmentedControl
                    variant="pill"
                    fullWidth
                    value={prefs.accountability}
                    onValueChange={(value) =>
                      void update({ accountability: value as AccountabilityStyle })
                    }
                    options={ACCOUNTABILITY_STYLES.map((value) => ({
                      value,
                      label: t(`settings.notificationsSettings.accountability.${value}`),
                    }))}
                  />
                  <Text className="px-4 text-xs" style={{ color: theme.colors.text.secondary }}>
                    {t(
                      `settings.notificationsSettings.accountabilityHints.${prefs.accountability}`
                    )}
                  </Text>
                </View>
                <View className="px-4">
                  <ToggleInput items={planItems} />
                </View>
                {notificationsWorkoutReminders && prefs.accountability === 'structured' ? (
                  <View className="gap-2 px-4">
                    <Text className="px-4 text-sm" style={{ color: theme.colors.text.secondary }}>
                      {t('settings.notificationsSettings.reminderLead')}
                    </Text>
                    <SegmentedControl
                      variant="pill"
                      fullWidth
                      value={String(prefs.reminderLeadMinutes)}
                      onValueChange={(value) =>
                        void update({
                          reminderLeadMinutes: Number(
                            value
                          ) as (typeof REMINDER_LEAD_MINUTES)[number],
                        })
                      }
                      options={REMINDER_LEAD_MINUTES.map((minutes) => ({
                        value: String(minutes),
                        label:
                          minutes === 0
                            ? t('settings.notificationsSettings.leadOnTime')
                            : t('settings.notificationsSettings.leadMinutes', { minutes }),
                      }))}
                    />
                  </View>
                ) : null}
              </View>
            ) : null}

            <View className="gap-4">
              {sectionTitle(t('settings.notificationsSettings.sections.reports'))}
              <View className="px-4">
                <ToggleInput items={reportItems} />
              </View>
            </View>

            <View className="gap-4">
              {sectionTitle(
                t('settings.notificationsSettings.sections.quiet'),
                t('settings.notificationsSettings.quietExempt')
              )}
              <View className="px-4">
                <ToggleInput items={quietItems} />
              </View>
              {prefs.quietHoursEnabled ? (
                <View className="gap-3 px-4">
                  <TimePickerInput
                    label={t('settings.notificationsSettings.quietFrom')}
                    selectedTime={clockToDate(prefs.quietStart)}
                    onPress={() => setTimePicker('start')}
                  />
                  <TimePickerInput
                    label={t('settings.notificationsSettings.quietUntil')}
                    selectedTime={clockToDate(prefs.quietEnd)}
                    onPress={() => setTimePicker('end')}
                  />
                </View>
              ) : null}
              <View className="gap-2 px-4">
                <Text className="px-4 text-sm" style={{ color: theme.colors.text.secondary }}>
                  {t('settings.notificationsSettings.pause')}
                </Text>
                <SegmentedControl
                  variant="pill"
                  fullWidth
                  value={pauseChoice}
                  onValueChange={(value) => void setPause(value as PauseChoice)}
                  options={[
                    { value: 'off', label: t('settings.notificationsSettings.pauseOptions.off') },
                    { value: '3', label: t('settings.notificationsSettings.pauseOptions.days3') },
                    { value: '7', label: t('settings.notificationsSettings.pauseOptions.week') },
                  ]}
                />
              </View>
            </View>

            <View className="gap-4">
              {sectionTitle(
                t('settings.notificationsSettings.sections.delivery'),
                delivery
                  ? t('settings.notificationsSettings.deliveryStatus', {
                      permission: t(
                        `settings.notificationsSettings.permission.${delivery.permission}`
                      ),
                      pending: delivery.pending,
                    })
                  : undefined
              )}
              <View className="gap-3 px-4">
                {needsExactAlarms && notificationsRestTimer ? (
                  <View className="gap-2">
                    <Text className="text-sm text-text-secondary">
                      {t('settings.notificationsSettings.exactAlarmsHint')}
                    </Text>
                    <Button
                      label={t('settings.notificationsSettings.allowExactAlarms')}
                      variant="secondary"
                      width="full"
                      onPress={() =>
                        inBackground(
                          requestAccess({ onTime: true }),
                          'NotificationsSettingsModal.requestExactAlarms'
                        )
                      }
                    />
                  </View>
                ) : null}
                <Button
                  label={t('settings.notificationsSettings.testAlert')}
                  variant="secondary"
                  width="full"
                  icon={BellRing}
                  onPress={() => void NotificationService.testRestTimerNotification(5)}
                />
                <Button
                  label={t('settings.notificationsSettings.openSystemSettings')}
                  variant="secondary"
                  width="full"
                  onPress={() => void Linking.openSettings()}
                />
              </View>
            </View>

            <TimePickerModal
              visible={timePicker !== null}
              onClose={() => setTimePicker(null)}
              selectedTime={clockToDate(timePicker === 'end' ? prefs.quietEnd : prefs.quietStart)}
              title={t('timePicker.selectTime')}
              onTimeSelect={(time) => {
                void update(
                  timePicker === 'end'
                    ? { quietEnd: formatClockTime(time) }
                    : { quietStart: formatClockTime(time) }
                );
                setTimePicker(null);
              }}
            />
          </>
        ) : null}
      </View>
    </FullScreenModal>
  );
}
