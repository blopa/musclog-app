import {
  Bell,
  Bluetooth,
  Bot,
  Brain,
  CalendarDays,
  ChartNoAxesCombined,
  Cloud,
  Dumbbell,
  FileText,
  HardDrive,
  Heart,
  Languages,
  LifeBuoy,
  Lock,
  type LucideIcon,
  Megaphone,
  Mic,
  Palette,
  Salad,
  TrendingUp,
} from 'lucide-react-native';

import type { WebsiteSeoRouteKey } from '@/components/website/websiteMetadata';
import { cloudBaseUrl } from '@/utils/cloud/cloudBaseUrl';

export type GuidePlatform = 'android' | 'phone';

export type GuideChoice = { titleKey: string; descriptionKey?: string };

export type GuideChoices = readonly GuideChoice[] | { from: string; hintsFrom?: string };

export type GuideEntry = {
  id: string;
  titleKey: string;
  descriptionKey?: string;
  hintKey?: string;
  setting?: string;
  byDefault?: boolean | null;
  choices?: GuideChoices;
  platform?: GuidePlatform;
};

export type GuideBlock = { titleKey?: string; entries: readonly GuideEntry[] };

export type GuideScreen = {
  id: string;
  icon: LucideIcon;
  titleKey: string;
  subtitleKey?: string;
  introKey: string;
  platform?: GuidePlatform;
  isAvailable?: () => boolean;
  blocks: readonly GuideBlock[];
};

export type SettingsGuideGroup = { titleKey: string; screens: readonly GuideScreen[] };

export type SettingsGuidePage = {
  slug: string;
  routeKey: WebsiteSeoRouteKey;
  titleKey: string;
  headingKey: string;
  introKey: string;
  groups: readonly SettingsGuideGroup[];
};

const GENERAL: SettingsGuidePage = {
  slug: 'general-settings',
  routeKey: 'guideGeneral',
  titleKey: 'settings.groups.general',
  headingKey: 'websiteGuide.pages.general.title',
  introKey: 'websiteGuide.pages.general.intro',
  groups: [
    {
      titleKey: 'settings.groups.general',
      screens: [
        {
          id: 'units-and-language',
          icon: Languages,
          titleKey: 'settings.basicSettings.title',
          subtitleKey: 'settings.basicSettings.subtitle',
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
        {
          id: 'appearance-and-home',
          icon: Palette,
          titleKey: 'settings.visualSettings.title',
          subtitleKey: 'settings.visualSettings.subtitle',
          introKey: 'websiteGuide.screens.appearanceAndHome',
          blocks: [
            {
              entries: [
                {
                  id: 'what-you-track',
                  titleKey: 'settings.trackingFocus.sectionTitle',
                  descriptionKey: 'settings.trackingFocus.sectionSubtitle',
                  setting: 'trackingFocus',
                  choices: { from: 'settings.trackingFocus.options' },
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
                  choices: { from: 'settings.visualSettings.centerButton.options' },
                },
                {
                  id: 'bar-shortcuts',
                  titleKey: 'websiteGuide.entries.barShortcuts.title',
                  descriptionKey: 'settings.visualSettings.sectionSubtitle',
                  hintKey: 'websiteGuide.entries.barShortcuts.hint',
                  choices: { from: 'settings.visualSettings.navItems' },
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
                  choices: { from: 'settings.homeSummaryCard.options' },
                },
                {
                  id: 'home-heatmaps',
                  titleKey: 'settings.homeHeatmaps.popupTitle',
                  descriptionKey: 'settings.homeHeatmaps.popupSubtitle',
                  setting: 'homeHeatmaps',
                  choices: { from: 'settings.homeHeatmaps.options' },
                },
                {
                  id: 'heatmap-layout',
                  titleKey: 'settings.homeHeatmaps.layout.popupTitle',
                  descriptionKey: 'settings.homeHeatmaps.layout.popupSubtitle',
                  hintKey: 'websiteGuide.entries.heatmapLayoutHint',
                  setting: 'homeHeatmapLayout',
                  choices: { from: 'settings.homeHeatmaps.layout.options' },
                },
                {
                  id: 'home-balance-scores',
                  titleKey: 'settings.homeBalanceScores.popupTitle',
                  descriptionKey: 'settings.homeBalanceScores.popupSubtitle',
                  setting: 'homeBalanceScores',
                  choices: { from: 'settings.homeBalanceScores.options' },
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
        {
          id: 'notifications',
          icon: Bell,
          titleKey: 'settings.notificationsSettings.title',
          subtitleKey: 'settings.notificationsSettings.subtitle',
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
                  choices: { from: 'settings.notificationsSettings.lockScreenOptions' },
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
                  choices: {
                    from: 'settings.notificationsSettings.accountability',
                    hintsFrom: 'settings.notificationsSettings.accountabilityHints',
                  },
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
                  choices: { from: 'settings.notificationsSettings.pauseOptions' },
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
        {
          id: 'privacy-and-app-lock',
          icon: Lock,
          titleKey: 'settings.privacySettings.title',
          subtitleKey: 'settings.privacySettings.subtitle',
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
                  choices: { from: 'lock.areas' },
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
      ],
    },
  ],
};

const TRAINING: SettingsGuidePage = {
  slug: 'training-settings',
  routeKey: 'guideTraining',
  titleKey: 'settings.groups.training',
  headingKey: 'websiteGuide.pages.training.title',
  introKey: 'websiteGuide.pages.training.intro',
  groups: [
    {
      titleKey: 'settings.groups.training',
      screens: [
        {
          id: 'workout-settings',
          icon: Dumbbell,
          titleKey: 'settings.workoutSettings.title',
          subtitleKey: 'settings.workoutSettings.subtitle',
          introKey: 'websiteGuide.screens.workoutSettings',
          blocks: [
            {
              titleKey: 'workoutSettings.autonomy.title',
              entries: [
                {
                  id: 'suggest-weights',
                  titleKey: 'workoutSettings.autonomy.suggest',
                  descriptionKey: 'workoutSettings.autonomy.suggestHint',
                  hintKey: 'websiteGuide.entries.suggestWeightsHint',
                  setting: 'workoutAutonomy',
                  byDefault: true,
                },
                {
                  id: 'weight-first',
                  titleKey: 'settings.advancedSettings.progressionModeWeightFirst',
                  descriptionKey: 'settings.advancedSettings.progressionModeWeightFirstSubtitle',
                  hintKey: 'websiteGuide.entries.weightFirstHint',
                  setting: 'progressionMode',
                  byDefault: false,
                },
              ],
            },
            {
              titleKey: 'workoutSettings.restTimer.title',
              entries: [
                {
                  id: 'rest-auto-start',
                  titleKey: 'workoutSettings.restTimer.autoStart',
                  descriptionKey: 'workoutSettings.restTimer.autoStartHint',
                  setting: 'autoStartRestTimer',
                },
                {
                  id: 'rest-game',
                  titleKey: 'workoutSettings.restTimer.restGame',
                  descriptionKey: 'workoutSettings.restTimer.restGameDescription',
                  setting: 'restGame',
                },
                {
                  id: 'rest-haptics',
                  titleKey: 'workoutSettings.restTimer.haptics',
                  descriptionKey: 'workoutSettings.restTimer.hapticsHint',
                  setting: 'restTimerHaptics',
                  platform: 'phone',
                },
                {
                  id: 'stronger-haptics',
                  titleKey: 'workoutSettings.restTimer.strongHaptics',
                  descriptionKey: 'workoutSettings.restTimer.strongHapticsHint',
                  setting: 'restHapticStrength',
                  byDefault: false,
                  platform: 'phone',
                },
                {
                  id: 'alert-sound',
                  titleKey: 'workoutSettings.restTimer.alertSound',
                  descriptionKey: 'workoutSettings.restTimer.alertSoundHint',
                  setting: 'restAlertSound',
                  byDefault: true,
                  platform: 'phone',
                },
                {
                  id: 'heads-up',
                  titleKey: 'workoutSettings.restTimer.headsUp',
                  descriptionKey: 'workoutSettings.restTimer.headsUpHint',
                  setting: 'restHeadsUpSeconds',
                },
                {
                  id: 'default-rest',
                  titleKey: 'workoutSettings.restTimer.defaultRest',
                  descriptionKey: 'workoutSettings.restTimer.defaultRestHint',
                  setting: 'defaultRestSeconds',
                },
              ],
            },
            {
              titleKey: 'workoutSettings.gyms.title',
              entries: [
                {
                  id: 'my-gyms',
                  titleKey: 'workoutSettings.gyms.add',
                  descriptionKey: 'workoutSettings.gyms.subtitle',
                  hintKey: 'websiteGuide.entries.gymsHint',
                  setting: 'activeGymId',
                },
              ],
            },
            {
              titleKey: 'workoutSettings.restrictions.title',
              entries: [
                {
                  id: 'exercises-to-avoid',
                  titleKey: 'websiteGuide.entries.restrictions.title',
                  descriptionKey: 'workoutSettings.restrictions.subtitle',
                  hintKey: 'websiteGuide.entries.restrictions.hint',
                  choices: { from: 'workoutSettings.restrictions.kind' },
                },
              ],
            },
          ],
        },
        {
          id: 'devices',
          icon: Bluetooth,
          titleKey: 'devices.title',
          subtitleKey: 'devices.settingsRow.addSensor',
          introKey: 'websiteGuide.screens.devices',
          platform: 'phone',
          blocks: [
            {
              entries: [
                {
                  id: 'add-device',
                  titleKey: 'devices.add',
                  descriptionKey: 'websiteGuide.entries.addDevice',
                },
              ],
            },
            {
              titleKey: 'devices.inWorkouts.title',
              entries: [
                {
                  id: 'sensor-auto-connect',
                  titleKey: 'devices.inWorkouts.autoConnect',
                  descriptionKey: 'devices.inWorkouts.autoConnectHint',
                  setting: 'sensorAutoConnect',
                },
                {
                  id: 'sensor-chart-data',
                  titleKey: 'devices.inWorkouts.chartData',
                  descriptionKey: 'devices.inWorkouts.chartDataHint',
                  setting: 'bleGenerateChartPayload',
                },
              ],
            },
          ],
        },
        {
          id: 'comeback-plan',
          icon: TrendingUp,
          titleKey: 'comeback.settings.title',
          subtitleKey: 'comeback.settings.subtitle',
          introKey: 'websiteGuide.screens.comeback',
          blocks: [],
        },
        {
          id: 'your-year',
          icon: ChartNoAxesCombined,
          titleKey: 'yearInReview.settingsRow.title',
          subtitleKey: 'yearInReview.settingsRow.subtitle',
          introKey: 'websiteGuide.screens.yourYear',
          blocks: [],
        },
      ],
    },
  ],
};

const FOOD_AND_HEALTH: SettingsGuidePage = {
  slug: 'food-and-health-settings',
  routeKey: 'guideFoodHealth',
  titleKey: 'settings.groups.nutritionHealth',
  headingKey: 'websiteGuide.pages.foodAndHealth.title',
  introKey: 'websiteGuide.pages.foodAndHealth.intro',
  groups: [
    {
      titleKey: 'settings.groups.nutritionHealth',
      screens: [
        {
          id: 'food-and-nutrition',
          icon: Salad,
          titleKey: 'settings.nutritionSettings.title',
          subtitleKey: 'settings.nutritionSettings.subtitle',
          introKey: 'websiteGuide.screens.foodAndNutrition',
          blocks: [
            {
              titleKey: 'settings.foodDiary.sectionTitle',
              entries: [
                {
                  id: 'group-food-by',
                  titleKey: 'settings.foodDiary.grouping.popupTitle',
                  descriptionKey: 'settings.foodDiary.grouping.popupSubtitle',
                  setting: 'foodDiaryGrouping',
                  choices: { from: 'settings.foodDiary.grouping.options' },
                },
                {
                  id: 'visible-macros',
                  titleKey: 'settings.nutritionDisplay.popupTitle',
                  descriptionKey: 'settings.nutritionDisplay.popupSubtitle',
                  setting: 'nutritionDisplay',
                  choices: [
                    { titleKey: 'settings.nutritionDisplay.carbs' },
                    { titleKey: 'settings.nutritionDisplay.protein' },
                    { titleKey: 'settings.nutritionDisplay.fats' },
                    { titleKey: 'settings.nutritionDisplay.fiber' },
                    { titleKey: 'settings.nutritionDisplay.alcohol' },
                  ],
                },
                {
                  id: 'compact-view',
                  titleKey: 'settings.foodDiary.compact.title',
                  descriptionKey: 'settings.foodDiary.compact.description',
                  setting: 'foodDiaryCompact',
                },
                {
                  id: 'intuitive-tracking',
                  titleKey: 'settings.advancedSettings.intuitiveEatingMode',
                  descriptionKey: 'settings.advancedSettings.intuitiveEatingModeSubtitle',
                  setting: 'intuitiveEatingMode',
                },
                {
                  id: 'food-shortcuts',
                  titleKey: 'settings.foodDiary.quickActions.title',
                  descriptionKey: 'settings.foodDiary.quickActions.description',
                  setting: 'foodQuickActions',
                },
              ],
            },
            {
              titleKey: 'settings.nutritionSettings.logging',
              entries: [
                {
                  id: 'grams-and-ounces',
                  titleKey: 'settings.advancedSettings.showFoodWeightUnits',
                  descriptionKey: 'settings.advancedSettings.showFoodWeightUnitsSubtitle',
                  setting: 'showFoodWeightUnits',
                },
                {
                  id: 'carbs-include-fiber',
                  titleKey: 'settings.advancedSettings.includeFiberInCarbs',
                  descriptionKey: 'settings.advancedSettings.includeFiberInCarbsSubtitle',
                  hintKey: 'websiteGuide.entries.carbsIncludeFiberHint',
                  setting: 'includeFiberInCarbs',
                  byDefault: null,
                },
                {
                  id: 'always-edit-food',
                  titleKey: 'settings.advancedSettings.alwaysAllowFoodEditing',
                  descriptionKey: 'settings.advancedSettings.alwaysAllowFoodEditingSubtitle',
                  setting: 'alwaysAllowFoodEditing',
                },
                {
                  id: 'fasting-days',
                  titleKey: 'settings.advancedSettings.enableFastedDay',
                  descriptionKey: 'settings.advancedSettings.enableFastedDaySubtitle',
                  setting: 'enableFastedDay',
                },
              ],
            },
            {
              titleKey: 'settings.basicSettings.foodSearchSource',
              entries: [
                {
                  id: 'food-search-sources',
                  titleKey: 'websiteGuide.entries.foodSources.title',
                  descriptionKey: 'settings.basicSettings.foodSearchLocalAlways',
                  setting: 'foodSearchSource',
                  choices: [
                    {
                      titleKey: 'settings.basicSettings.foodSearchOpenFoodFacts',
                      descriptionKey: 'settings.basicSettings.foodSearchOpenFoodFactsDescription',
                    },
                    {
                      titleKey: 'settings.basicSettings.foodSearchUSDA',
                      descriptionKey: 'settings.basicSettings.foodSearchUSDADescription',
                    },
                    {
                      titleKey: 'settings.basicSettings.foodSearchMusclog',
                      descriptionKey: 'settings.basicSettings.foodSearchMusclogDescription',
                    },
                    {
                      titleKey: 'settings.basicSettings.foodSearchCnf',
                      descriptionKey: 'websiteGuide.entries.foodSources.cnf',
                    },
                  ],
                },
              ],
            },
            {
              titleKey: 'settings.nutritionSettings.camera',
              entries: [
                {
                  id: 'all-in-one-camera',
                  titleKey: 'settings.advancedSettings.allInOneCamera',
                  descriptionKey: 'settings.advancedSettings.allInOneCameraSubtitle',
                  setting: 'allInOneCamera',
                  byDefault: true,
                  platform: 'phone',
                },
                {
                  id: 'ai-meal-camera',
                  titleKey: 'settings.aiSettings.mealCameraFlow.title',
                  descriptionKey: 'settings.aiSettings.mealCameraFlow.description',
                  setting: 'aiMealCameraFlow',
                  choices: [
                    {
                      titleKey: 'settings.aiSettings.mealCameraFlow.detailed',
                      descriptionKey: 'settings.aiSettings.mealCameraFlow.detailedHint',
                    },
                    {
                      titleKey: 'settings.aiSettings.mealCameraFlow.quick',
                      descriptionKey: 'settings.aiSettings.mealCameraFlow.quickHint',
                    },
                  ],
                },
                {
                  id: 'label-reader',
                  titleKey: 'textReader.settings.title',
                  descriptionKey: 'websiteGuide.entries.labelReader',
                  platform: 'phone',
                },
              ],
            },
            {
              titleKey: 'settings.nutritionSettings.targets',
              entries: [
                {
                  id: 'body-fat-calculations',
                  titleKey: 'settings.advancedSettings.useBfForCalculations',
                  descriptionKey: 'settings.advancedSettings.useBfForCalculationsSubtitle',
                  setting: 'useBfForCalculations',
                },
                {
                  id: 'minimum-calories',
                  titleKey: 'settings.advancedSettings.disableMinimumCalories',
                  descriptionKey: 'settings.advancedSettings.disableMinimumCaloriesSubtitle',
                  hintKey: 'websiteGuide.entries.minimumCaloriesHint',
                  setting: 'disableMinimumCalories',
                },
              ],
            },
          ],
        },
        {
          id: 'health-sync',
          icon: Heart,
          titleKey: 'websiteGuide.healthSync.title',
          subtitleKey: 'settings.basicSettings.healthDataSubtitle',
          introKey: 'websiteGuide.screens.healthSync',
          platform: 'phone',
          blocks: [
            {
              entries: [
                {
                  id: 'connect-health',
                  titleKey: 'settings.basicSettings.connectHealthData',
                  descriptionKey: 'settings.basicSettings.healthDataPrivacy',
                  setting: 'connectHealthData',
                },
                {
                  id: 'read-health',
                  titleKey: 'settings.basicSettings.readHealthData',
                  descriptionKey: 'websiteGuide.entries.readHealth',
                  setting: 'readHealthData',
                  choices: [
                    {
                      titleKey: 'settings.basicSettings.healthSync.readBodyMetrics',
                      descriptionKey: 'settings.basicSettings.healthSync.readBodyMetricsSubtitle',
                    },
                    {
                      titleKey: 'settings.basicSettings.healthSync.readNutrition',
                      descriptionKey: 'websiteGuide.entries.readHealthFood',
                    },
                  ],
                },
                {
                  id: 'write-health',
                  titleKey: 'settings.basicSettings.writeHealthData',
                  descriptionKey: 'websiteGuide.entries.writeHealth',
                  setting: 'writeHealthData',
                  choices: [
                    {
                      titleKey: 'settings.basicSettings.healthSync.writeBodyMetrics',
                      descriptionKey: 'settings.basicSettings.healthSync.writeBodyMetricsSubtitle',
                    },
                    {
                      titleKey: 'settings.basicSettings.healthSync.writeNutrition',
                      descriptionKey: 'settings.basicSettings.healthSync.writeNutritionSubtitle',
                    },
                    {
                      titleKey: 'settings.basicSettings.healthSync.writeWorkouts',
                      descriptionKey: 'settings.basicSettings.healthSync.writeWorkoutsSubtitle',
                    },
                  ],
                },
                {
                  id: 'sync-now',
                  titleKey: 'settings.basicSettings.syncNow',
                  descriptionKey: 'websiteGuide.entries.syncNow',
                },
                {
                  id: 'manage-access',
                  titleKey: 'settings.basicSettings.healthSync.manageAccess',
                  descriptionKey: 'websiteGuide.entries.manageAccess',
                },
                {
                  id: 'double-counting',
                  titleKey: 'settings.basicSettings.healthSync.doubleCounting',
                  descriptionKey: 'settings.basicSettings.healthSync.doubleCountingSubtitle',
                  hintKey: 'websiteGuide.entries.doubleCountingHint',
                },
              ],
            },
          ],
        },
        {
          id: 'cycle-settings',
          icon: CalendarDays,
          titleKey: 'cycle.settings.title',
          subtitleKey: 'cycle.settings.subtitle',
          introKey: 'websiteGuide.screens.cycle',
          blocks: [
            {
              titleKey: 'cycle.settings.sectionTracking',
              entries: [
                {
                  id: 'cycle-start',
                  titleKey: 'cycle.personalize.question',
                  descriptionKey: 'websiteGuide.entries.cycleStart',
                  choices: [
                    {
                      titleKey: 'cycle.personalize.trackBleeding',
                      descriptionKey: 'cycle.personalize.trackBleedingHint',
                    },
                    {
                      titleKey: 'cycle.personalize.trackSymptoms',
                      descriptionKey: 'cycle.personalize.trackSymptomsHint',
                    },
                    {
                      titleKey: 'cycle.personalize.skip',
                      descriptionKey: 'cycle.personalize.skipHint',
                    },
                  ],
                },
              ],
            },
            {
              titleKey: 'cycle.settings.sectionReminders',
              entries: [
                {
                  id: 'cycle-reminders',
                  titleKey: 'cycle.reminders.status.turnOn',
                  descriptionKey: 'websiteGuide.entries.cycleReminders',
                  platform: 'phone',
                  choices: [
                    { titleKey: 'cycle.reminders.periodStart.label' },
                    { titleKey: 'cycle.reminders.periodDue.label' },
                    { titleKey: 'cycle.reminders.periodLate.label' },
                    { titleKey: 'cycle.reminders.fertileWindow.label' },
                    { titleKey: 'cycle.reminders.dailyLog.label' },
                    { titleKey: 'cycle.reminders.endCheck.label' },
                    { titleKey: 'cycle.reminders.pill.label' },
                    { titleKey: 'cycle.reminders.backup.label' },
                  ],
                },
                {
                  id: 'cycle-lock-screen',
                  titleKey: 'cycle.reminders.style.title',
                  descriptionKey: 'cycle.reminders.style.hint',
                  setting: 'cycleNotificationStyle',
                  platform: 'phone',
                  choices: [
                    { titleKey: 'cycle.reminders.style.private' },
                    { titleKey: 'cycle.reminders.style.subtle' },
                    { titleKey: 'cycle.reminders.style.detailed' },
                  ],
                },
                {
                  id: 'cycle-pause-reminders',
                  titleKey: 'cycle.reminders.pause.title',
                  descriptionKey: 'cycle.reminders.pause.hint',
                  platform: 'phone',
                },
              ],
            },
            {
              titleKey: 'cycle.settings.sectionUsual',
              entries: [
                {
                  id: 'cycle-usual-lengths',
                  titleKey: 'websiteGuide.entries.cycleLengths.title',
                  descriptionKey: 'websiteGuide.entries.cycleLengths.description',
                },
                {
                  id: 'cycle-life-stage',
                  titleKey: 'cycle.settings.changeContext',
                  descriptionKey: 'websiteGuide.entries.cycleLifeStage',
                },
              ],
            },
            {
              titleKey: 'cycle.settings.sectionShown',
              entries: [
                {
                  id: 'cycle-predictions',
                  titleKey: 'cycle.settings.showPredictions',
                  descriptionKey: 'cycle.settings.showPredictionsHint',
                  setting: 'cycleShowPredictions',
                },
                {
                  id: 'cycle-fertility',
                  titleKey: 'cycle.settings.showFertility',
                  descriptionKey: 'cycle.settings.showFertilityHint',
                  setting: 'cycleShowFertility',
                },
              ],
            },
            {
              titleKey: 'cycle.personalize.title',
              entries: [
                {
                  id: 'cycle-goals',
                  titleKey: 'cycle.personalize.goalsTitle',
                  descriptionKey: 'cycle.personalize.goalsHint',
                  choices: { from: 'cycle.personalize.goals' },
                },
                {
                  id: 'cycle-quick-log',
                  titleKey: 'cycle.personalize.quickTitle',
                  descriptionKey: 'cycle.personalize.quickHint',
                },
                {
                  id: 'cycle-daily-fields',
                  titleKey: 'cycle.personalize.fieldsTitle',
                  descriptionKey: 'cycle.personalize.fieldsHint',
                  choices: { from: 'cycle.personalize.fields' },
                },
                {
                  id: 'cycle-health-store',
                  titleKey: 'cycle.complete.healthTitle',
                  descriptionKey: 'cycle.complete.healthHint',
                  platform: 'phone',
                },
              ],
            },
            {
              titleKey: 'cycle.settings.sectionExport',
              entries: [
                {
                  id: 'cycle-share',
                  titleKey: 'cycle.complete.sharing',
                  descriptionKey: 'cycle.complete.sharingHint',
                },
                {
                  id: 'cycle-summary',
                  titleKey: 'cycle.settings.summaryTitle',
                  descriptionKey: 'cycle.settings.summaryHint',
                },
                {
                  id: 'cycle-backup',
                  titleKey: 'cycle.portability.title',
                  descriptionKey: 'websiteGuide.entries.cycleBackup',
                },
                {
                  id: 'cycle-csv',
                  titleKey: 'websiteGuide.entries.cycleCsv.title',
                  descriptionKey: 'websiteGuide.entries.cycleCsv.description',
                },
              ],
            },
            {
              titleKey: 'cycle.settings.sectionManage',
              entries: [
                {
                  id: 'cycle-pause',
                  titleKey: 'cycle.settings.pause',
                  descriptionKey: 'cycle.settings.pauseHint',
                },
                {
                  id: 'cycle-delete',
                  titleKey: 'cycle.settings.delete.action',
                  descriptionKey: 'cycle.settings.delete.message',
                },
              ],
            },
          ],
        },
      ],
    },
  ],
};

const AI_AND_VOICE: SettingsGuidePage = {
  slug: 'ai-and-voice-settings',
  routeKey: 'guideAiVoice',
  titleKey: 'settings.groups.ai',
  headingKey: 'websiteGuide.pages.aiAndVoice.title',
  introKey: 'websiteGuide.pages.aiAndVoice.intro',
  groups: [
    {
      titleKey: 'settings.groups.ai',
      screens: [
        {
          id: 'ai-providers',
          icon: Bot,
          titleKey: 'settings.aiSettings.title',
          subtitleKey: 'settings.aiSettings.subtitle',
          introKey: 'websiteGuide.screens.aiProviders',
          blocks: [
            {
              titleKey: 'websiteGuide.entries.runByMusclog',
              entries: [
                {
                  id: 'musclog-iron',
                  titleKey: 'premium.title',
                  descriptionKey: 'websiteGuide.entries.iron',
                  platform: 'phone',
                },
                {
                  id: 'free-tier',
                  titleKey: 'settings.aiSettings.musclogFreeTier.sectionTitle',
                  descriptionKey: 'settings.aiSettings.musclogFreeTier.toggleSubtitle',
                  hintKey: 'websiteGuide.entries.freeTierHint',
                  setting: 'useMusclogFreeTier',
                  platform: 'phone',
                },
              ],
            },
            {
              titleKey: 'settings.aiSettings.order.title',
              entries: [
                {
                  id: 'ai-order',
                  titleKey: 'websiteGuide.entries.aiOrder',
                  descriptionKey: 'settings.aiSettings.order.description',
                  setting: 'aiProviderOrder',
                },
                {
                  id: 'ai-fallback',
                  titleKey: 'settings.aiSettings.fallback.toggle',
                  descriptionKey: 'settings.aiSettings.fallback.toggleSubtitle',
                  setting: 'aiFallback',
                },
                {
                  id: 'smart-routing',
                  titleKey: 'websiteGuide.entries.smartRouting',
                  descriptionKey: 'onDeviceAi.routerModel.description',
                  platform: 'phone',
                },
              ],
            },
            {
              titleKey: 'websiteGuide.entries.ownKey.section',
              entries: [
                {
                  id: 'own-key',
                  titleKey: 'websiteGuide.entries.ownKey.title',
                  descriptionKey: 'websiteGuide.entries.ownKey.description',
                },
                {
                  id: 'ai-model',
                  titleKey: 'settings.aiSettings.selectModel',
                  descriptionKey: 'websiteGuide.entries.aiModel',
                },
                {
                  id: 'test-key',
                  titleKey: 'settings.aiSettings.testKey',
                  descriptionKey: 'websiteGuide.entries.testKey',
                },
                {
                  id: 'model-list',
                  titleKey: 'settings.aiSettings.modelList.toggle',
                  descriptionKey: 'settings.aiSettings.modelList.toggleSubtitle',
                  setting: 'autoUpdateAiModels',
                },
              ],
            },
            {
              titleKey: 'settings.aiSettings.localLlmIntegration',
              entries: [
                {
                  id: 'local-llm',
                  titleKey: 'settings.aiSettings.enableLocalLlm',
                  descriptionKey: 'websiteGuide.entries.localLlm',
                  setting: 'enableLocalLlm',
                },
                {
                  id: 'local-llm-key',
                  titleKey: 'settings.aiSettings.localLlmApiKey',
                  descriptionKey: 'settings.aiSettings.localLlmApiKeyHelper',
                  setting: 'localLlmApiKey',
                },
                {
                  id: 'custom-headers',
                  titleKey: 'settings.aiSettings.customHeaders.title',
                  descriptionKey: 'settings.aiSettings.customHeaders.helper',
                },
              ],
            },
            {
              titleKey: 'onDeviceAi.settings.sectionTitle',
              entries: [
                {
                  id: 'on-device-ai',
                  titleKey: 'onDeviceAi.settings.toggle',
                  descriptionKey: 'onDeviceAi.settings.toggleSubtitle',
                  hintKey: 'onDeviceAi.settings.priorityNote',
                  platform: 'phone',
                  choices: [
                    {
                      titleKey: 'onDeviceAi.settings.engine.apple',
                      descriptionKey: 'websiteGuide.entries.appleIntelligence',
                    },
                    {
                      titleKey: 'onDeviceAi.settings.engine.model',
                      descriptionKey: 'websiteGuide.entries.downloadedModel',
                    },
                  ],
                },
              ],
            },
          ],
        },
        {
          id: 'ai-behavior',
          icon: Brain,
          titleKey: 'settings.aiBehavior.title',
          subtitleKey: 'settings.aiBehavior.subtitle',
          introKey: 'websiteGuide.screens.aiBehavior',
          blocks: [
            {
              titleKey: 'settings.aiSettings.insightsAlerts',
              entries: [
                {
                  id: 'nutrition-insights',
                  titleKey: 'settings.aiSettings.dailyNutritionInsights',
                  descriptionKey: 'settings.aiSettings.dailyNutritionInsightsSubtitle',
                  setting: 'dailyNutritionInsights',
                  byDefault: false,
                },
                {
                  id: 'workout-insights',
                  titleKey: 'settings.aiSettings.workoutInsights',
                  descriptionKey: 'settings.aiSettings.workoutInsightsSubtitle',
                  setting: 'workoutInsights',
                  byDefault: false,
                },
              ],
            },
            {
              titleKey: 'settings.aiSettings.thinkingLevel.label',
              entries: [
                {
                  id: 'thinking-level',
                  titleKey: 'websiteGuide.entries.thinkingLevel.title',
                  descriptionKey: 'websiteGuide.entries.thinkingLevel.description',
                  setting: 'thinkingLevel',
                  choices: { from: 'settings.aiSettings.thinkingLevel.levels' },
                },
              ],
            },
            {
              titleKey: 'settings.aiSettings.memorySettings',
              entries: [
                {
                  id: 'ai-memories',
                  titleKey: 'settings.aiSettings.maxAiMemories',
                  descriptionKey: 'settings.aiSettings.maxAiMemoriesSubtitle',
                  setting: 'maxAiMemories',
                },
                {
                  id: 'nutrition-history',
                  titleKey: 'settings.aiSettings.nutritionLogHistoryDays',
                  descriptionKey: 'settings.aiSettings.nutritionLogHistoryDaysSubtitle',
                  setting: 'nutritionLogHistoryDays',
                },
                {
                  id: 'workout-history',
                  titleKey: 'settings.aiSettings.workoutHistoryDays',
                  descriptionKey: 'settings.aiSettings.workoutHistoryDaysSubtitle',
                  setting: 'workoutHistoryDays',
                },
              ],
            },
            {
              titleKey: 'settings.aiSettings.imageProcessing',
              entries: [
                {
                  id: 'ocr-before-ai',
                  titleKey: 'settings.aiSettings.useOcrBeforeAi',
                  descriptionKey: 'settings.aiSettings.useOcrBeforeAiSubtitle',
                  setting: 'useOcrBeforeAi',
                },
                {
                  id: 'foundation-foods',
                  titleKey: 'settings.aiSettings.sendFoundationFoodsToLlm',
                  descriptionKey: 'settings.aiSettings.sendFoundationFoodsToLlmSubtitle',
                  setting: 'sendFoundationFoodsToLlm',
                },
                {
                  id: 'photo-quality',
                  titleKey: 'settings.aiSettings.photoQuality.title',
                  descriptionKey: 'settings.aiSettings.photoQuality.intro',
                  setting: 'aiImageQuality',
                  platform: 'phone',
                  choices: { from: 'settings.aiSettings.photoQuality.tier' },
                },
              ],
            },
            {
              titleKey: 'coach.personaPicker.title',
              entries: [
                {
                  id: 'coach-personality',
                  titleKey: 'websiteGuide.entries.coachPersonality.title',
                  descriptionKey: 'coach.personaPicker.subtitle',
                  hintKey: 'websiteGuide.entries.coachPersonality.hint',
                  setting: 'coachPersona',
                },
              ],
            },
            {
              titleKey: 'settings.aiSettings.customPrompts',
              entries: [
                {
                  id: 'prompt-language',
                  titleKey: 'settings.aiSettings.promptLanguage.title',
                  descriptionKey: 'settings.aiSettings.promptLanguage.description',
                  hintKey: 'websiteGuide.entries.promptLanguageHint',
                  setting: 'promptLanguage',
                },
                {
                  id: 'custom-prompts',
                  titleKey: 'settings.aiSettings.manageCustomPrompts',
                  descriptionKey: 'settings.aiSettings.noPromptsDescription',
                },
              ],
            },
          ],
        },
        {
          id: 'voice',
          icon: Mic,
          titleKey: 'speechRecognition.settings.title',
          subtitleKey: 'speechRecognition.settings.subtitle',
          introKey: 'websiteGuide.screens.voice',
          blocks: [
            {
              titleKey: 'voiceInput.tools.sectionTitle',
              entries: [
                {
                  id: 'voice-tools',
                  titleKey: 'voiceInput.tools.rowTitle',
                  descriptionKey: 'voiceInput.tools.sheetSubtitle',
                  setting: 'voiceCommandTools',
                },
                {
                  id: 'voice-auto-send',
                  titleKey: 'voiceInput.autoSend.title',
                  descriptionKey: 'voiceInput.autoSend.hint',
                  setting: 'voiceAutoSendSeconds',
                },
              ],
            },
            {
              titleKey: 'websiteGuide.entries.speechSection',
              entries: [
                {
                  id: 'speech-recognizer',
                  titleKey: 'speechRecognition.engine.heading',
                  descriptionKey: 'websiteGuide.entries.speechRecognizer',
                  setting: 'speechEngine',
                  platform: 'phone',
                  choices: [
                    {
                      titleKey: 'speechRecognition.engine.auto',
                      descriptionKey: 'speechRecognition.engine.autoHint',
                    },
                    {
                      titleKey: 'speechRecognition.engine.system',
                      descriptionKey: 'speechRecognition.engine.systemHint',
                    },
                    {
                      titleKey: 'speechRecognition.engine.local',
                      descriptionKey: 'speechRecognition.engine.localHint',
                    },
                  ],
                },
                {
                  id: 'speech-language',
                  titleKey: 'speechRecognition.systemLanguage.heading',
                  descriptionKey: 'speechRecognition.systemLanguage.description',
                  platform: 'android',
                },
                {
                  id: 'speech-models',
                  titleKey: 'speechRecognition.models.heading',
                  descriptionKey: 'speechRecognition.models.description',
                  setting: 'speechLocalModel',
                  platform: 'phone',
                  choices: {
                    from: 'speechRecognition.models.option',
                    hintsFrom: 'speechRecognition.models.note',
                  },
                },
              ],
            },
          ],
        },
      ],
    },
  ],
};

const DATA_AND_ABOUT: SettingsGuidePage = {
  slug: 'data-settings',
  routeKey: 'guideData',
  titleKey: 'websiteGuide.dataAndAbout',
  headingKey: 'websiteGuide.pages.dataAndAbout.title',
  introKey: 'websiteGuide.pages.dataAndAbout.intro',
  groups: [
    {
      titleKey: 'settings.groups.data',
      screens: [
        {
          id: 'musclog-cloud',
          icon: Cloud,
          titleKey: 'cloud.title',
          subtitleKey: 'cloud.intro.headline',
          introKey: 'websiteGuide.screens.cloud',
          isAvailable: () => cloudBaseUrl() !== null,
          blocks: [
            {
              entries: [
                {
                  id: 'cloud-uploaded',
                  titleKey: 'cloud.intro.uploaded.title',
                  descriptionKey: 'cloud.intro.uploaded.description',
                },
                {
                  id: 'cloud-stays',
                  titleKey: 'cloud.intro.stays.title',
                  descriptionKey: 'cloud.intro.stays.description',
                },
                {
                  id: 'cloud-readable',
                  titleKey: 'cloud.intro.readable.title',
                  descriptionKey: 'cloud.intro.readable.description',
                },
                {
                  id: 'cloud-assistants',
                  titleKey: 'cloud.assistants.title',
                  descriptionKey: 'cloud.assistants.intro',
                },
                {
                  id: 'cloud-delete',
                  titleKey: 'cloud.delete.action',
                  descriptionKey: 'cloud.delete.body',
                },
              ],
            },
          ],
        },
        {
          id: 'backups-and-data',
          icon: HardDrive,
          titleKey: 'settings.advancedSettings.title',
          subtitleKey: 'settings.advancedSettings.subtitle',
          introKey: 'settings.advancedSettings.backupReminder',
          blocks: [
            {
              titleKey: 'settings.advancedSettings.dataPortability',
              entries: [
                {
                  id: 'export-data',
                  titleKey: 'settings.advancedSettings.exportFitnessData',
                  descriptionKey: 'settings.advancedSettings.exportFitnessDataSubtitle',
                  hintKey: 'websiteGuide.entries.exportHint',
                },
                {
                  id: 'local-backups',
                  titleKey: 'settings.advancedSettings.manageLocalBackups',
                  descriptionKey: 'settings.advancedSettings.manageLocalBackupsSubtitle',
                },
                {
                  id: 'storage',
                  titleKey: 'settings.advancedSettings.storage.title',
                  descriptionKey: 'settings.advancedSettings.storageSubtitle',
                  platform: 'phone',
                },
                {
                  id: 'import-data',
                  titleKey: 'settings.advancedSettings.importFitnessData',
                  descriptionKey: 'settings.advancedSettings.importFitnessDataSubtitle',
                  hintKey: 'websiteGuide.entries.importHint',
                },
                {
                  id: 'optical-transfer',
                  titleKey: 'settings.advancedSettings.opticalTransfer',
                  descriptionKey: 'settings.advancedSettings.opticalTransferSubtitle',
                  hintKey: 'websiteGuide.entries.opticalHint',
                },
                {
                  id: 'import-workouts',
                  titleKey: 'workoutImport.entry.title',
                  descriptionKey: 'workoutImport.entry.subtitle',
                  hintKey: 'websiteGuide.entries.importWorkoutsHint',
                },
                {
                  id: 'export-encryption',
                  titleKey: 'settings.advancedSettings.requireExportEncryption',
                  descriptionKey: 'settings.advancedSettings.requireExportEncryptionSubtitle',
                  setting: 'requireExportEncryption',
                },
              ],
            },
            {
              titleKey: 'bleWorkoutData.sectionTitle',
              entries: [
                {
                  id: 'sensor-files',
                  titleKey: 'bleWorkoutData.title',
                  descriptionKey: 'bleWorkoutData.subtitle',
                },
              ],
            },
            {
              titleKey: 'settings.advancedSettings.dataManagement',
              entries: [
                {
                  id: 'advanced-data',
                  titleKey: 'settings.advancedSettings.enableAdvancedDataManagement',
                  descriptionKey: 'settings.advancedSettings.enableAdvancedDataManagementSubtitle',
                  hintKey: 'websiteGuide.entries.advancedDataHint',
                  setting: 'advancedDataManagement',
                  choices: [
                    {
                      titleKey: 'settings.advancedSettings.manageFoodData',
                      descriptionKey: 'settings.advancedSettings.manageFoodDataSubtitle',
                    },
                    {
                      titleKey: 'settings.advancedSettings.manageNutritionLogsData',
                      descriptionKey: 'settings.advancedSettings.manageNutritionLogsDataSubtitle',
                    },
                    {
                      titleKey: 'settings.advancedSettings.manageMealsData',
                      descriptionKey: 'settings.advancedSettings.manageMealsDataSubtitle',
                    },
                    {
                      titleKey: 'settings.advancedSettings.managePortionsData',
                      descriptionKey: 'settings.advancedSettings.managePortionsDataSubtitle',
                    },
                    {
                      titleKey: 'settings.advancedSettings.manageWorkoutsData',
                      descriptionKey: 'settings.advancedSettings.manageWorkoutsDataSubtitle',
                    },
                    {
                      titleKey: 'settings.advancedSettings.manageWorkoutsLogData',
                      descriptionKey: 'settings.advancedSettings.manageWorkoutsLogDataSubtitle',
                    },
                    {
                      titleKey: 'settings.advancedSettings.manageMetricsData',
                      descriptionKey: 'settings.advancedSettings.manageMetricsDataSubtitle',
                    },
                    {
                      titleKey: 'settings.advancedSettings.manageExercisesData',
                      descriptionKey: 'settings.advancedSettings.manageExercisesDataSubtitle',
                    },
                    {
                      titleKey: 'settings.advancedSettings.manageGoalsData',
                      descriptionKey: 'settings.advancedSettings.manageGoalsDataSubtitle',
                    },
                    {
                      titleKey: 'settings.advancedSettings.manageCheckinsData',
                      descriptionKey: 'settings.advancedSettings.manageCheckinsDataSubtitle',
                    },
                    {
                      titleKey: 'settings.chatMessages.title',
                      descriptionKey: 'settings.chatMessages.subtitle',
                    },
                  ],
                },
              ],
            },
            {
              titleKey: 'settings.advancedSettings.dangerZone',
              entries: [
                {
                  id: 'clear-app-data',
                  titleKey: 'settings.advancedSettings.clearAppData',
                  descriptionKey: 'settings.advancedSettings.clearAppDataSubtitle',
                  hintKey: 'settings.advancedSettings.clearAppDataWarning',
                },
              ],
            },
          ],
        },
      ],
    },
    {
      titleKey: 'settings.groups.about',
      screens: [
        {
          id: 'help-and-feedback',
          icon: LifeBuoy,
          titleKey: 'settings.helpAndFeedback.title',
          subtitleKey: 'settings.helpAndFeedback.subtitle',
          introKey: 'websiteGuide.screens.help',
          blocks: [
            {
              entries: [
                {
                  id: 'report-bug',
                  titleKey: 'settings.helpAndFeedback.reportBug',
                  descriptionKey: 'settings.helpAndFeedback.githubHint',
                },
                {
                  id: 'request-feature',
                  titleKey: 'settings.helpAndFeedback.requestFeature',
                  descriptionKey: 'settings.helpAndFeedback.githubHint',
                },
                {
                  id: 'sources',
                  titleKey: 'common.sources.title',
                  descriptionKey: 'common.sources.subtitle',
                },
                {
                  id: 'email-support',
                  titleKey: 'settings.helpAndFeedback.email',
                  descriptionKey: 'settings.helpAndFeedback.emailHint',
                },
                {
                  id: 'rate-musclog',
                  titleKey: 'settings.helpAndFeedback.rate',
                  descriptionKey: 'settings.helpAndFeedback.rateHint',
                  platform: 'android',
                },
                {
                  id: 'support-musclog',
                  titleKey: 'supporter.row.title',
                  descriptionKey: 'supporter.explanation',
                  platform: 'phone',
                },
              ],
            },
          ],
        },
        {
          id: 'whats-new',
          icon: Megaphone,
          titleKey: 'whatsNew.settingsCard.title',
          subtitleKey: 'whatsNew.settingsCard.subtitle',
          introKey: 'websiteGuide.screens.whatsNew',
          blocks: [],
        },
        {
          id: 'legal',
          icon: FileText,
          titleKey: 'websiteGuide.legal.title',
          subtitleKey: 'websiteGuide.legal.subtitle',
          introKey: 'websiteGuide.screens.legal',
          blocks: [
            {
              entries: [
                {
                  id: 'terms',
                  titleKey: 'settings.termsOfService',
                  descriptionKey: 'websiteGuide.entries.terms',
                },
                {
                  id: 'privacy-policy',
                  titleKey: 'settings.privacyPolicy',
                  descriptionKey: 'websiteGuide.entries.privacyPolicy',
                },
                {
                  id: 'notices',
                  titleKey: 'onDeviceAi.notices.link',
                  descriptionKey: 'onDeviceAi.notices.linkSubtitle',
                },
                {
                  id: 'support-project',
                  titleKey: 'settings.supportProject.title',
                  descriptionKey: 'websiteGuide.entries.supportProject',
                },
              ],
            },
          ],
        },
      ],
    },
  ],
};

export const SETTINGS_GUIDE_PAGES: readonly SettingsGuidePage[] = [
  GENERAL,
  TRAINING,
  FOOD_AND_HEALTH,
  AI_AND_VOICE,
  DATA_AND_ABOUT,
];
