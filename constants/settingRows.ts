import type { SettingName } from '@/constants/settingDefinitions';

export const SETTING_ROWS = {
  aiFallback: {
    titleKey: 'settings.aiSettings.fallback.toggle',
    descriptionKey: 'settings.aiSettings.fallback.toggleSubtitle',
  },
  autoUpdateAiModels: {
    titleKey: 'settings.aiSettings.modelList.toggle',
    descriptionKey: 'settings.aiSettings.modelList.toggleSubtitle',
  },
  dailyNutritionInsights: {
    titleKey: 'settings.aiSettings.dailyNutritionInsights',
    descriptionKey: 'settings.aiSettings.dailyNutritionInsightsSubtitle',
  },
  workoutInsights: {
    titleKey: 'settings.aiSettings.workoutInsights',
    descriptionKey: 'settings.aiSettings.workoutInsightsSubtitle',
  },
  requireExportEncryption: {
    titleKey: 'settings.advancedSettings.requireExportEncryption',
    descriptionKey: 'settings.advancedSettings.requireExportEncryptionSubtitle',
  },
  foodDiaryCompact: {
    titleKey: 'settings.foodDiary.compact.title',
    descriptionKey: 'settings.foodDiary.compact.description',
  },
  intuitiveEatingMode: {
    titleKey: 'settings.advancedSettings.intuitiveEatingMode',
    descriptionKey: 'settings.advancedSettings.intuitiveEatingModeSubtitle',
  },
  showFoodWeightUnits: {
    titleKey: 'settings.advancedSettings.showFoodWeightUnits',
    descriptionKey: 'settings.advancedSettings.showFoodWeightUnitsSubtitle',
  },
  includeFiberInCarbs: {
    titleKey: 'settings.advancedSettings.includeFiberInCarbs',
    descriptionKey: 'settings.advancedSettings.includeFiberInCarbsSubtitle',
  },
  alwaysAllowFoodEditing: {
    titleKey: 'settings.advancedSettings.alwaysAllowFoodEditing',
    descriptionKey: 'settings.advancedSettings.alwaysAllowFoodEditingSubtitle',
  },
  enableFastedDay: {
    titleKey: 'settings.advancedSettings.enableFastedDay',
    descriptionKey: 'settings.advancedSettings.enableFastedDaySubtitle',
  },
  allInOneCamera: {
    titleKey: 'settings.advancedSettings.allInOneCamera',
    descriptionKey: 'settings.advancedSettings.allInOneCameraSubtitle',
  },
  useBfForCalculations: {
    titleKey: 'settings.advancedSettings.useBfForCalculations',
    descriptionKey: 'settings.advancedSettings.useBfForCalculationsSubtitle',
  },
  disableMinimumCalories: {
    titleKey: 'settings.advancedSettings.disableMinimumCalories',
    descriptionKey: 'settings.advancedSettings.disableMinimumCaloriesSubtitle',
  },
  cycleShowPredictions: {
    titleKey: 'cycle.settings.showPredictions',
    descriptionKey: 'cycle.settings.showPredictionsHint',
  },
  cycleShowFertility: {
    titleKey: 'cycle.settings.showFertility',
    descriptionKey: 'cycle.settings.showFertilityHint',
  },
  showHomeSteps: {
    titleKey: 'settings.homeDailyStats.showHomeSteps.title',
    descriptionKey: 'settings.homeDailyStats.showHomeSteps.description',
  },
  showDailyMoodPrompt: {
    titleKey: 'settings.advancedSettings.dailyMoodPrompt',
    descriptionKey: 'settings.advancedSettings.dailyMoodPromptSubtitle',
  },
  showDailyWaterPrompt: {
    titleKey: 'settings.advancedSettings.dailyWaterPrompt',
    descriptionKey: 'settings.advancedSettings.dailyWaterPromptSubtitle',
  },
  showDailySupplementPrompt: {
    titleKey: 'settings.advancedSettings.dailySupplementPrompt',
    descriptionKey: 'settings.advancedSettings.dailySupplementPromptSubtitle',
  },
  showDietBalance: {
    titleKey: 'settings.advancedSettings.showDietBalance',
    descriptionKey: 'settings.advancedSettings.showDietBalanceSubtitle',
  },
  showTrainingBalance: {
    titleKey: 'settings.advancedSettings.showTrainingBalance',
    descriptionKey: 'settings.advancedSettings.showTrainingBalanceSubtitle',
  },
  showWeightPrediction: {
    titleKey: 'settings.advancedSettings.showWeightPrediction',
    descriptionKey: 'settings.advancedSettings.showWeightPredictionSubtitle',
  },
  chartTooltipPosition: {
    titleKey: 'settings.advancedSettings.chartTooltipLeft',
    descriptionKey: 'settings.advancedSettings.chartTooltipLeftSubtitle',
  },
  showLoggy: {
    titleKey: 'settings.loggy.show.title',
    descriptionKey: 'settings.loggy.show.description',
  },
  animatedLoggy: {
    titleKey: 'settings.loggy.animated.title',
    descriptionKey: 'settings.loggy.animated.description',
  },
  hapticFeedback: {
    titleKey: 'settings.haptics.feedback.title',
    descriptionKey: 'settings.haptics.feedback.description',
  },
  notifications: {
    titleKey: 'settings.notificationsSettings.mainToggle',
    descriptionKey: 'settings.notificationsSettings.mainToggleSubtitle',
  },
  anonymousBugReport: {
    titleKey: 'settings.advancedSettings.anonymousBugReport',
    descriptionKey: 'settings.advancedSettings.anonymousBugReportSubtitle',
  },
  workoutAutonomy: {
    titleKey: 'workoutSettings.autonomy.suggest',
    descriptionKey: 'workoutSettings.autonomy.suggestHint',
  },
  progressionMode: {
    titleKey: 'settings.advancedSettings.progressionModeWeightFirst',
    descriptionKey: 'settings.advancedSettings.progressionModeWeightFirstSubtitle',
  },
  autoStartRestTimer: {
    titleKey: 'workoutSettings.restTimer.autoStart',
    descriptionKey: 'workoutSettings.restTimer.autoStartHint',
  },
  restGame: {
    titleKey: 'workoutSettings.restTimer.restGame',
    descriptionKey: 'workoutSettings.restTimer.restGameDescription',
  },
  restTimerHaptics: {
    titleKey: 'workoutSettings.restTimer.haptics',
    descriptionKey: 'workoutSettings.restTimer.hapticsHint',
  },
  restHapticStrength: {
    titleKey: 'workoutSettings.restTimer.strongHaptics',
    descriptionKey: 'workoutSettings.restTimer.strongHapticsHint',
  },
  restAlertSound: {
    titleKey: 'workoutSettings.restTimer.alertSound',
    descriptionKey: 'workoutSettings.restTimer.alertSoundHint',
  },
} as const satisfies Partial<Record<SettingName, { titleKey: string; descriptionKey: string }>>;

export function settingRow<K extends keyof typeof SETTING_ROWS>(setting: K) {
  return { ...SETTING_ROWS[setting], setting };
}
