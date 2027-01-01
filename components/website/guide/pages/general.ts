import { Bell, Languages, Lock, Palette } from 'lucide-react-native';

import type { GuideScreenContent } from '@/components/website/guide/guideTypes';
import type { SettingsScreenId } from '@/constants/settingsMenu';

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
              { titleKey: 'editFitnessDetails.metric' },
              { titleKey: 'editFitnessDetails.imperial' },
            ],
          },
          {
            id: 'energy-unit',
            titleKey: 'settings.basicSettings.energyUnit',
            descriptionKey: 'settings.basicSettings.energyUnitHint',
            setting: 'energyUnit',
            choices: [
              { titleKey: 'settings.basicSettings.energyUnitKcal' },
              { titleKey: 'settings.basicSettings.energyUnitKj' },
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
            choices: [
              {
                titleKey: 'settings.trackingFocus.options.both.label',
                descriptionKey: 'settings.trackingFocus.options.both.description',
              },
              {
                titleKey: 'settings.trackingFocus.options.workout.label',
                descriptionKey: 'settings.trackingFocus.options.workout.description',
              },
              {
                titleKey: 'settings.trackingFocus.options.nutrition.label',
                descriptionKey: 'settings.trackingFocus.options.nutrition.description',
              },
            ],
          },
          {
            id: 'theme',
            titleKey: 'settings.theme.sectionTitle',
            descriptionKey: 'websiteGuide.entries.theme',
            setting: 'themePlated',
            choices: [
              {
                titleKey: 'settings.theme.plated.title',
                descriptionKey: 'settings.theme.plated.description',
              },
              {
                titleKey: 'settings.theme.background.title',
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
            choices: [
              {
                titleKey: 'settings.visualSettings.centerButton.options.auto.label',
                descriptionKey: 'settings.visualSettings.centerButton.options.auto.description',
              },
              {
                titleKey: 'settings.visualSettings.centerButton.options.camera.label',
                descriptionKey: 'settings.visualSettings.centerButton.options.camera.description',
              },
              {
                titleKey: 'settings.visualSettings.centerButton.options.voice.label',
                descriptionKey: 'settings.visualSettings.centerButton.options.voice.description',
              },
            ],
          },
          {
            id: 'bar-shortcuts',
            titleKey: 'websiteGuide.entries.barShortcuts.title',
            descriptionKey: 'settings.visualSettings.sectionSubtitle',
            hintKey: 'websiteGuide.entries.barShortcuts.hint',
            choices: [
              { titleKey: 'settings.visualSettings.navItems.workouts' },
              { titleKey: 'settings.visualSettings.navItems.food' },
              { titleKey: 'settings.visualSettings.navItems.profile' },
              { titleKey: 'settings.visualSettings.navItems.coach' },
              { titleKey: 'settings.visualSettings.navItems.cycle' },
              { titleKey: 'settings.visualSettings.navItems.settings' },
              { titleKey: 'settings.visualSettings.navItems.progress' },
              { titleKey: 'settings.visualSettings.navItems.checkin' },
              { titleKey: 'settings.visualSettings.navItems.notes' },
            ],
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
            choices: [
              {
                titleKey: 'settings.homeSummaryCard.options.daily_summary.label',
                descriptionKey: 'settings.homeSummaryCard.options.daily_summary.description',
              },
              {
                titleKey: 'settings.homeSummaryCard.options.weekly_streak.label',
                descriptionKey: 'settings.homeSummaryCard.options.weekly_streak.description',
              },
            ],
          },
          {
            id: 'home-heatmaps',
            titleKey: 'settings.homeHeatmaps.popupTitle',
            descriptionKey: 'settings.homeHeatmaps.popupSubtitle',
            setting: 'homeHeatmaps',
            choices: [
              {
                titleKey: 'settings.homeHeatmaps.options.none.label',
                descriptionKey: 'settings.homeHeatmaps.options.none.description',
              },
              {
                titleKey: 'settings.homeHeatmaps.options.workouts.label',
                descriptionKey: 'settings.homeHeatmaps.options.workouts.description',
              },
              {
                titleKey: 'settings.homeHeatmaps.options.nutrition.label',
                descriptionKey: 'settings.homeHeatmaps.options.nutrition.description',
              },
              {
                titleKey: 'settings.homeHeatmaps.options.both.label',
                descriptionKey: 'settings.homeHeatmaps.options.both.description',
              },
            ],
          },
          {
            id: 'heatmap-layout',
            titleKey: 'settings.homeHeatmaps.layout.popupTitle',
            descriptionKey: 'settings.homeHeatmaps.layout.popupSubtitle',
            hintKey: 'websiteGuide.entries.heatmapLayoutHint',
            setting: 'homeHeatmapLayout',
            choices: [
              {
                titleKey: 'settings.homeHeatmaps.layout.options.full.label',
                descriptionKey: 'settings.homeHeatmaps.layout.options.full.description',
              },
              {
                titleKey: 'settings.homeHeatmaps.layout.options.side_by_side.label',
                descriptionKey: 'settings.homeHeatmaps.layout.options.side_by_side.description',
              },
              {
                titleKey: 'settings.homeHeatmaps.layout.options.compact.label',
                descriptionKey: 'settings.homeHeatmaps.layout.options.compact.description',
              },
            ],
          },
          {
            id: 'home-balance-scores',
            titleKey: 'settings.homeBalanceScores.popupTitle',
            descriptionKey: 'settings.homeBalanceScores.popupSubtitle',
            setting: 'homeBalanceScores',
            choices: [
              {
                titleKey: 'settings.homeBalanceScores.options.none.label',
                descriptionKey: 'settings.homeBalanceScores.options.none.description',
              },
              {
                titleKey: 'settings.homeBalanceScores.options.training.label',
                descriptionKey: 'settings.homeBalanceScores.options.training.description',
              },
              {
                titleKey: 'settings.homeBalanceScores.options.diet.label',
                descriptionKey: 'settings.homeBalanceScores.options.diet.description',
              },
              {
                titleKey: 'settings.homeBalanceScores.options.both.label',
                descriptionKey: 'settings.homeBalanceScores.options.both.description',
              },
            ],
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
            byDefault: false,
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
            choices: [
              { titleKey: 'settings.notificationsSettings.lockScreenOptions.full' },
              { titleKey: 'settings.notificationsSettings.lockScreenOptions.minimal' },
            ],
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
            choices: [
              {
                titleKey: 'settings.notificationsSettings.accountability.structured',
                descriptionKey: 'settings.notificationsSettings.accountabilityHints.structured',
              },
              {
                titleKey: 'settings.notificationsSettings.accountability.gentle',
                descriptionKey: 'settings.notificationsSettings.accountabilityHints.gentle',
              },
              {
                titleKey: 'settings.notificationsSettings.accountability.flexible',
                descriptionKey: 'settings.notificationsSettings.accountabilityHints.flexible',
              },
            ],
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
            choices: [
              { titleKey: 'settings.notificationsSettings.pauseOptions.off' },
              { titleKey: 'settings.notificationsSettings.pauseOptions.days3' },
              { titleKey: 'settings.notificationsSettings.pauseOptions.week' },
            ],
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
            choices: [
              {
                titleKey: 'lock.areas.app.label',
                descriptionKey: 'lock.areas.app.hint',
              },
              {
                titleKey: 'lock.areas.cycle.label',
                descriptionKey: 'lock.areas.cycle.hint',
              },
              {
                titleKey: 'lock.areas.workout.label',
                descriptionKey: 'lock.areas.workout.hint',
              },
              {
                titleKey: 'lock.areas.nutrition.label',
                descriptionKey: 'lock.areas.nutrition.hint',
              },
              {
                titleKey: 'lock.areas.progress.label',
                descriptionKey: 'lock.areas.progress.hint',
              },
            ],
          },
          {
            id: 'bug-reports',
            titleKey: 'settings.advancedSettings.anonymousBugReport',
            descriptionKey: 'settings.advancedSettings.anonymousBugReportSubtitle',
            setting: 'anonymousBugReport',
            byDefault: true,
          },
        ],
      },
    ],
  },
} satisfies Partial<Record<SettingsScreenId, GuideScreenContent>>;
