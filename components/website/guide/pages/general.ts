import { Bell, Languages, Lock, Palette } from 'lucide-react-native';

import { LOCK_AREA_COPY } from '@/components/lock/lockAreas';
import type { GuideScreenContent } from '@/components/website/guide/guideTypes';
import {
  ACCOUNTABILITY_COPY,
  ENERGY_UNIT_COPY,
  HOME_BALANCE_SCORES_COPY,
  HOME_HEATMAP_LAYOUT_COPY,
  HOME_HEATMAPS_COPY,
  HOME_SUMMARY_CARD_COPY,
  LOCK_SCREEN_DETAIL_COPY,
  NAV_CENTER_ACTION_COPY,
  NAV_ITEM_COPY,
  NOTIFICATION_PAUSE_COPY,
  TRACKING_FOCUS_COPY,
  UNITS_COPY,
} from '@/constants/settingChoices';
import {
  APP_LOCK_SCOPES,
  HOME_BALANCE_SCORES_OPTIONS,
  HOME_HEATMAP_LAYOUT_OPTIONS,
  HOME_HEATMAPS_OPTIONS,
  HOME_SUMMARY_CARD_OPTIONS,
  NAV_CENTER_ACTION_CHOICES,
  NAV_ITEM_KEYS,
} from '@/constants/settings';
import type { SettingsScreenId } from '@/constants/settingsMenu';
import { TRACKING_FOCUSES } from '@/constants/trackingFocus';
import {
  ACCOUNTABILITY_STYLES,
  LOCK_SCREEN_DETAILS,
  PAUSE_CHOICES,
} from '@/utils/notificationPolicy';

export const GENERAL_SCREENS = {
  'units-and-language': {
    icon: Languages,
    introKey: 'websiteGuide.screens.unitsAndLanguage',
    blocks: [
      {
        entries: [
          {
            id: 'units',
            titleKey: 'editFitnessDetails.units',
            descriptionKey: 'websiteGuide.entries.units',
            setting: 'units',
            choices: [
              { labelKey: UNITS_COPY.metric.labelKey },
              { labelKey: UNITS_COPY.imperial.labelKey },
            ],
          },
          {
            id: 'energy-unit',
            titleKey: 'settings.basicSettings.energyUnit',
            descriptionKey: 'settings.basicSettings.energyUnitHint',
            setting: 'energyUnit',
            choices: [
              { labelKey: ENERGY_UNIT_COPY.kcal.labelKey },
              { labelKey: ENERGY_UNIT_COPY.kj.labelKey },
            ],
          },
        ],
      },
      {
        titleKey: 'settings.basicSettings.localization',
        entries: [
          {
            id: 'language',
            titleKey: 'settings.basicSettings.language',
            descriptionKey: 'websiteGuide.entries.language',
            setting: 'language',
          },
          {
            id: 'translate-foods',
            titleKey: 'settings.basicSettings.translateFoods',
            descriptionKey: 'websiteGuide.entries.translateFoods',
          },
          {
            id: 'translate-exercises',
            titleKey: 'settings.basicSettings.translateExercises',
            descriptionKey: 'websiteGuide.entries.translateExercises',
          },
        ],
      },
    ],
  },
  'appearance-and-home': {
    icon: Palette,
    introKey: 'websiteGuide.screens.appearanceAndHome',
    blocks: [
      {
        entries: [
          {
            id: 'what-you-track',
            titleKey: 'settings.trackingFocus.sectionTitle',
            descriptionKey: 'settings.trackingFocus.sectionSubtitle',
            setting: 'trackingFocus',
            choices: TRACKING_FOCUSES.map((focus) => TRACKING_FOCUS_COPY[focus]),
          },
          {
            id: 'theme',
            titleKey: 'settings.theme.sectionTitle',
            descriptionKey: 'websiteGuide.entries.theme',
            setting: 'themePlated',
            choices: [
              {
                labelKey: 'settings.theme.plated.title',
                descriptionKey: 'settings.theme.plated.description',
              },
              {
                labelKey: 'settings.theme.background.title',
                descriptionKey: 'settings.theme.background.description',
              },
            ],
          },
        ],
      },
      {
        titleKey: 'settings.visualSettings.sectionTitle',
        entries: [
          {
            id: 'center-button',
            titleKey: 'settings.visualSettings.centerButton.label',
            descriptionKey: 'settings.visualSettings.centerButton.popupSubtitle',
            setting: 'navCenterAction',
            choices: NAV_CENTER_ACTION_CHOICES.map((action) => NAV_CENTER_ACTION_COPY[action]),
          },
          {
            id: 'bar-shortcuts',
            titleKey: 'websiteGuide.entries.barShortcuts.title',
            descriptionKey: 'settings.visualSettings.sectionSubtitle',
            hintKey: 'websiteGuide.entries.barShortcuts.hint',
            choices: NAV_ITEM_KEYS.map((item) => NAV_ITEM_COPY[item]),
          },
        ],
      },
      {
        titleKey: 'settings.visualSettings.homeTitle',
        entries: [
          {
            id: 'home-actions',
            titleKey: 'settings.homeActions.popupTitle',
            descriptionKey: 'websiteGuide.entries.homeActions',
            setting: 'homeActions',
          },
          {
            id: 'home-summary-card',
            titleKey: 'settings.homeSummaryCard.popupTitle',
            descriptionKey: 'settings.homeSummaryCard.popupSubtitle',
            hintKey: 'websiteGuide.entries.homeSummaryCardHint',
            setting: 'homeSummaryCard',
            choices: HOME_SUMMARY_CARD_OPTIONS.map((card) => HOME_SUMMARY_CARD_COPY[card]),
          },
          {
            id: 'home-heatmaps',
            titleKey: 'settings.homeHeatmaps.popupTitle',
            descriptionKey: 'settings.homeHeatmaps.popupSubtitle',
            setting: 'homeHeatmaps',
            choices: HOME_HEATMAPS_OPTIONS.map((option) => HOME_HEATMAPS_COPY[option]),
          },
          {
            id: 'heatmap-layout',
            titleKey: 'settings.homeHeatmaps.layout.popupTitle',
            descriptionKey: 'settings.homeHeatmaps.layout.popupSubtitle',
            hintKey: 'websiteGuide.entries.heatmapLayoutHint',
            setting: 'homeHeatmapLayout',
            choices: HOME_HEATMAP_LAYOUT_OPTIONS.map((layout) => HOME_HEATMAP_LAYOUT_COPY[layout]),
          },
          {
            id: 'home-balance-scores',
            titleKey: 'settings.homeBalanceScores.popupTitle',
            descriptionKey: 'settings.homeBalanceScores.popupSubtitle',
            setting: 'homeBalanceScores',
            choices: HOME_BALANCE_SCORES_OPTIONS.map((option) => HOME_BALANCE_SCORES_COPY[option]),
          },
          {
            id: 'show-steps',
            titleKey: 'settings.homeDailyStats.showHomeSteps.title',
            descriptionKey: 'settings.homeDailyStats.showHomeSteps.description',
            hintKey: 'websiteGuide.entries.showStepsHint',
            setting: 'showHomeSteps',
          },
          {
            id: 'mood-prompt',
            titleKey: 'settings.advancedSettings.dailyMoodPrompt',
            descriptionKey: 'settings.advancedSettings.dailyMoodPromptSubtitle',
            setting: 'showDailyMoodPrompt',
          },
          {
            id: 'water-prompt',
            titleKey: 'settings.advancedSettings.dailyWaterPrompt',
            descriptionKey: 'settings.advancedSettings.dailyWaterPromptSubtitle',
            setting: 'showDailyWaterPrompt',
          },
          {
            id: 'supplement-prompt',
            titleKey: 'settings.advancedSettings.dailySupplementPrompt',
            descriptionKey: 'settings.advancedSettings.dailySupplementPromptSubtitle',
            setting: 'showDailySupplementPrompt',
          },
          {
            id: 'manage-supplements',
            titleKey: 'settings.advancedSettings.manageSupplements',
            descriptionKey: 'settings.advancedSettings.manageSupplementsSubtitle',
          },
        ],
      },
      {
        titleKey: 'settings.visualSettings.progressTitle',
        entries: [
          {
            id: 'diet-balance',
            titleKey: 'settings.advancedSettings.showDietBalance',
            descriptionKey: 'settings.advancedSettings.showDietBalanceSubtitle',
            setting: 'showDietBalance',
          },
          {
            id: 'training-balance',
            titleKey: 'settings.advancedSettings.showTrainingBalance',
            descriptionKey: 'settings.advancedSettings.showTrainingBalanceSubtitle',
            setting: 'showTrainingBalance',
          },
          {
            id: 'weight-prediction',
            titleKey: 'settings.advancedSettings.showWeightPrediction',
            descriptionKey: 'settings.advancedSettings.showWeightPredictionSubtitle',
            setting: 'showWeightPrediction',
          },
          {
            id: 'chart-tooltip',
            titleKey: 'settings.advancedSettings.chartTooltipLeft',
            descriptionKey: 'settings.advancedSettings.chartTooltipLeftSubtitle',
            setting: 'chartTooltipPosition',
            byDefault: false,
          },
        ],
      },
      {
        titleKey: 'settings.loggy.sectionTitle',
        entries: [
          {
            id: 'show-loggy',
            titleKey: 'settings.loggy.show.title',
            descriptionKey: 'settings.loggy.show.description',
            setting: 'showLoggy',
          },
          {
            id: 'animated-loggy',
            titleKey: 'settings.loggy.animated.title',
            descriptionKey: 'settings.loggy.animated.description',
            setting: 'animatedLoggy',
          },
        ],
      },
      {
        titleKey: 'settings.haptics.sectionTitle',
        entries: [
          {
            id: 'haptic-feedback',
            titleKey: 'settings.haptics.feedback.title',
            descriptionKey: 'settings.haptics.feedback.description',
            setting: 'hapticFeedback',
          },
        ],
      },
    ],
  },
  notifications: {
    icon: Bell,
    introKey: 'websiteGuide.screens.notifications',
    platform: 'phone',
    blocks: [
      {
        entries: [
          {
            id: 'enable-notifications',
            titleKey: 'settings.notificationsSettings.mainToggle',
            descriptionKey: 'settings.notificationsSettings.mainToggleSubtitle',
            setting: 'notifications',
          },
        ],
      },
      {
        titleKey: 'settings.notificationsSettings.sections.session',
        entries: [
          {
            id: 'rest-timer-alerts',
            titleKey: 'settings.notificationsSettings.restTimer',
            descriptionKey: 'settings.notificationsSettings.restTimerSubtitle',
          },
          {
            id: 'repeat-rest-alert',
            titleKey: 'settings.notificationsSettings.restTimerRepeat',
            descriptionKey: 'settings.notificationsSettings.restTimerRepeatSubtitle',
          },
          {
            id: 'active-workout',
            titleKey: 'settings.notificationsSettings.activeWorkout',
            descriptionKey: 'settings.notificationsSettings.activeWorkoutSubtitle',
          },
          {
            id: 'unfinished-workout',
            titleKey: 'settings.notificationsSettings.unfinishedWorkout',
            descriptionKey: 'settings.notificationsSettings.unfinishedWorkoutSubtitle',
          },
          {
            id: 'long-workout',
            titleKey: 'settings.notificationsSettings.workoutDuration',
            descriptionKey: 'settings.notificationsSettings.workoutDurationSubtitle',
          },
          {
            id: 'workout-clock',
            titleKey: 'settings.notificationsSettings.updateInterval',
            descriptionKey: 'websiteGuide.entries.workoutClock',
          },
          {
            id: 'lock-screen-details',
            titleKey: 'settings.notificationsSettings.lockScreen',
            descriptionKey: 'websiteGuide.entries.lockScreenDetails',
            choices: LOCK_SCREEN_DETAILS.map((detail) => LOCK_SCREEN_DETAIL_COPY[detail]),
          },
        ],
      },
      {
        titleKey: 'settings.notificationsSettings.sections.plan',
        entries: [
          {
            id: 'reminder-style',
            titleKey: 'websiteGuide.entries.reminderStyle.title',
            descriptionKey: 'websiteGuide.entries.reminderStyle.description',
            choices: ACCOUNTABILITY_STYLES.map((style) => ACCOUNTABILITY_COPY[style]),
          },
          {
            id: 'workout-reminders',
            titleKey: 'settings.notificationsSettings.workoutReminders',
            descriptionKey: 'settings.notificationsSettings.workoutRemindersSubtitle',
          },
          {
            id: 'goal-at-risk',
            titleKey: 'settings.notificationsSettings.goalAtRisk',
            descriptionKey: 'settings.notificationsSettings.goalAtRiskSubtitle',
          },
          {
            id: 'reminder-lead',
            titleKey: 'settings.notificationsSettings.reminderLead',
            descriptionKey: 'websiteGuide.entries.reminderLead',
          },
        ],
      },
      {
        titleKey: 'settings.notificationsSettings.sections.reports',
        entries: [
          {
            id: 'weekly-review-reminder',
            titleKey: 'settings.notificationsSettings.weeklyReview',
            descriptionKey: 'settings.notificationsSettings.weeklyReviewSubtitle',
          },
          {
            id: 'nutrition-overview',
            titleKey: 'settings.notificationsSettings.nutritionOverview',
            descriptionKey: 'settings.notificationsSettings.nutritionOverviewSubtitle',
          },
          {
            id: 'cycle-alerts',
            titleKey: 'settings.notificationsSettings.menstrualCycle',
            descriptionKey: 'settings.notificationsSettings.menstrualCycleSubtitle',
            hintKey: 'websiteGuide.entries.cycleAlertsHint',
          },
        ],
      },
      {
        titleKey: 'settings.notificationsSettings.sections.quiet',
        entries: [
          {
            id: 'quiet-hours',
            titleKey: 'settings.notificationsSettings.quietHours',
            descriptionKey: 'settings.notificationsSettings.quietHoursSubtitle',
            hintKey: 'settings.notificationsSettings.quietExempt',
          },
          {
            id: 'pause-reminders',
            titleKey: 'settings.notificationsSettings.pause',
            descriptionKey: 'websiteGuide.entries.pauseReminders',
            choices: PAUSE_CHOICES.map((choice) => NOTIFICATION_PAUSE_COPY[choice]),
          },
        ],
      },
      {
        titleKey: 'settings.notificationsSettings.sections.delivery',
        entries: [
          {
            id: 'test-alert',
            titleKey: 'settings.notificationsSettings.testAlert',
            descriptionKey: 'websiteGuide.entries.testAlert',
          },
          {
            id: 'on-time-alerts',
            titleKey: 'settings.notificationsSettings.allowExactAlarms',
            descriptionKey: 'settings.notificationsSettings.exactAlarmsHint',
            platform: 'android',
          },
          {
            id: 'system-notification-settings',
            titleKey: 'settings.notificationsSettings.openSystemSettings',
            descriptionKey: 'websiteGuide.entries.systemNotificationSettings',
          },
        ],
      },
    ],
  },
  'privacy-and-app-lock': {
    icon: Lock,
    introKey: 'websiteGuide.screens.privacy',
    blocks: [
      {
        entries: [
          {
            id: 'app-lock',
            titleKey: 'lock.settings.title',
            descriptionKey: 'lock.settings.hint',
            hintKey: 'lock.settings.note',
            setting: 'appLockScopes',
            platform: 'phone',
            choices: APP_LOCK_SCOPES.map((scope) => ({
              labelKey: LOCK_AREA_COPY[scope].labelKey,
              descriptionKey: LOCK_AREA_COPY[scope].hintKey,
            })),
          },
          {
            id: 'bug-reports',
            titleKey: 'settings.advancedSettings.anonymousBugReport',
            descriptionKey: 'settings.advancedSettings.anonymousBugReportSubtitle',
            setting: 'anonymousBugReport',
          },
        ],
      },
    ],
  },
} satisfies Partial<Record<SettingsScreenId, GuideScreenContent>>;
