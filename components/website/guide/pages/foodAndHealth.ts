import { CalendarDays, Heart, Salad } from 'lucide-react-native';

import type { GuideScreenContent } from '@/components/website/guide/guideTypes';
import {
  AI_MEAL_CAMERA_FLOW_COPY,
  CYCLE_GOAL_COPY,
  CYCLE_NOTIFICATION_STYLE_COPY,
  FOOD_DIARY_GROUPING_COPY,
  FOOD_SEARCH_SOURCE_COPY,
  NUTRITION_MACRO_COPY,
} from '@/constants/settingChoices';
import {
  AI_MEAL_CAMERA_FLOWS,
  CYCLE_NOTIFICATION_STYLES,
  FOOD_DIARY_GROUPING_OPTIONS,
} from '@/constants/settings';
import type { SettingsScreenId } from '@/constants/settingsMenu';
import { REMINDER_LABEL_KEYS } from '@/utils/cycle/cycleReminderCopy';
import type { CycleReminderKind } from '@/utils/cycle/cycleReminders';
import {
  CYCLE_GOALS,
  OBSERVATION_FIELD_LABEL_KEYS,
  OBSERVATION_FIELDS,
} from '@/utils/cycle/preferences';
import { CYCLE_TRACKING_CHOICES } from '@/utils/cycle/trackingMode';
import { NUTRITION_DISPLAY_MACROS } from '@/utils/nutritionDisplay';

const CYCLE_REMINDER_ORDER: readonly CycleReminderKind[] = [
  'period-start',
  'period-due',
  'period-late',
  'fertile-window',
  'daily-log',
  'end-check',
  'pill',
  'backup',
];

export const FOOD_AND_HEALTH_SCREENS = {
  'food-and-nutrition': {
    icon: Salad,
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
            choices: FOOD_DIARY_GROUPING_OPTIONS.map(
              (grouping) => FOOD_DIARY_GROUPING_COPY[grouping]
            ),
          },
          {
            id: 'day-starts-at',
            titleKey: 'settings.dayStart.title',
            descriptionKey: 'settings.dayStart.description',
            setting: 'dayStartMinutes',
          },
          {
            id: 'visible-macros',
            titleKey: 'settings.nutritionDisplay.popupTitle',
            descriptionKey: 'settings.nutritionDisplay.popupSubtitle',
            setting: 'nutritionDisplay',
            choices: NUTRITION_DISPLAY_MACROS.map((macro) => NUTRITION_MACRO_COPY[macro]),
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
                labelKey: FOOD_SEARCH_SOURCE_COPY.openfood.labelKey,
                descriptionKey: FOOD_SEARCH_SOURCE_COPY.openfood.descriptionKey,
              },
              {
                labelKey: FOOD_SEARCH_SOURCE_COPY.usda.labelKey,
                descriptionKey: FOOD_SEARCH_SOURCE_COPY.usda.descriptionKey,
              },
              {
                labelKey: FOOD_SEARCH_SOURCE_COPY.musclog.labelKey,
                descriptionKey: FOOD_SEARCH_SOURCE_COPY.musclog.descriptionKey,
              },
              {
                labelKey: FOOD_SEARCH_SOURCE_COPY.cnf.labelKey,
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
            choices: AI_MEAL_CAMERA_FLOWS.map((flow) => AI_MEAL_CAMERA_FLOW_COPY[flow]),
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
  'health-sync': {
    icon: Heart,
    titleKey: 'websiteGuide.healthSync.title',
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
                labelKey: 'settings.basicSettings.healthSync.readBodyMetrics',
                descriptionKey: 'settings.basicSettings.healthSync.readBodyMetricsSubtitle',
              },
              {
                labelKey: 'settings.basicSettings.healthSync.readNutrition',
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
                labelKey: 'settings.basicSettings.healthSync.writeBodyMetrics',
                descriptionKey: 'settings.basicSettings.healthSync.writeBodyMetricsSubtitle',
              },
              {
                labelKey: 'settings.basicSettings.healthSync.writeNutrition',
                descriptionKey: 'settings.basicSettings.healthSync.writeNutritionSubtitle',
              },
              {
                labelKey: 'settings.basicSettings.healthSync.writeWorkouts',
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
  'cycle-settings': {
    icon: CalendarDays,
    introKey: 'websiteGuide.screens.cycle',
    blocks: [
      {
        titleKey: 'cycle.settings.sectionTracking',
        entries: [
          {
            id: 'cycle-start',
            titleKey: 'cycle.personalize.question',
            descriptionKey: 'websiteGuide.entries.cycleStart',
            choices: CYCLE_TRACKING_CHOICES.map(({ labelKey, hintKey }) => ({
              labelKey,
              descriptionKey: hintKey,
            })),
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
            choices: CYCLE_REMINDER_ORDER.map((kind) => ({ labelKey: REMINDER_LABEL_KEYS[kind] })),
          },
          {
            id: 'cycle-lock-screen',
            titleKey: 'cycle.reminders.style.title',
            descriptionKey: 'cycle.reminders.style.hint',
            setting: 'cycleNotificationStyle',
            platform: 'phone',
            choices: CYCLE_NOTIFICATION_STYLES.map((style) => CYCLE_NOTIFICATION_STYLE_COPY[style]),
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
            choices: CYCLE_GOALS.map((goal) => CYCLE_GOAL_COPY[goal]),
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
            choices: OBSERVATION_FIELDS.map((field) => ({
              labelKey: OBSERVATION_FIELD_LABEL_KEYS[field],
            })),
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
} satisfies Partial<Record<SettingsScreenId, GuideScreenContent>>;
