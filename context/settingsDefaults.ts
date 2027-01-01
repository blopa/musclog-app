import {
  defaultSettings,
  type SettingName,
  SETTINGS,
  type SettingValue,
} from '@/constants/settingDefinitions';
import { type NavItemKey, type ThemeOption } from '@/constants/settings';
import { FOCUS_PRESETS } from '@/utils/trackingFocusPreset';

export const REGISTERED_SETTINGS = [
  'enableClaude',
  'autoUpdateAiModels',
  'useHostedAi',
  'aiProviderOrder',
  'aiFallback',
  'aiImageQuality',
  'aiMealCameraFlow',
  'promptLanguage',
  'onDeviceEngine',
  'premiumConsentVersion',
  'cycleShowPredictions',
  'cycleShowFertility',
  'cycleNotificationStyle',
  'cycleVariabilityHintDismissed',
  'workoutAutonomy',
  'thinkingLevel',
  'autoStartRestTimer',
  'restGame',
  'restTimerHaptics',
  'hapticFeedback',
  'restAlertSound',
  'restHapticStrength',
  'restHeadsUpSeconds',
  'defaultRestSeconds',
  'homeHeatmaps',
  'homeHeatmapLayout',
  'homeBalanceScores',
  'coachPersona',
  'showHomeSteps',
  'foodDiaryCompact',
  'allInOneCamera',
  'animatedLoggy',
  'showLoggy',
  'themePlated',
  'themeBackground',
  'foodDiaryGrouping',
  'foodQuickActions',
  'navCenterAction',
  'voiceAutoSendSeconds',
  'speechEngine',
  'speechLocalModel',
  'energyUnit',
  'labelEnergyUnit',
  'sensorAutoConnect',
  'readHealthBodyMetrics',
  'writeHealthBodyMetrics',
  'readHealthNutrition',
  'writeHealthNutrition',
  'writeHealthWorkouts',
  'trackingFocus',
  'guestUsername',
  'googleGeminiModel',
  'openAiModel',
  'claudeModel',
  'localLlmModel',
  'localLlmBaseUrl',
  'enableGoogleGemini',
  'enableOpenAi',
  'enableLocalLlm',
  'connectHealthData',
  'readHealthData',
  'writeHealthData',
  'notificationsWorkoutReminders',
  'notificationsActiveWorkout',
  'notificationsNutritionOverview',
  'notificationsMenstrualCycle',
  'notificationsRestTimer',
  'notificationsWorkoutDuration',
  'useOcrBeforeAi',
  'useMusclogFreeTier',
  'sendFoundationFoodsToLlm',
  'showDailyMoodPrompt',
  'showDailyWaterPrompt',
  'showDailySupplementPrompt',
  'alwaysAllowFoodEditing',
  'showWeightPrediction',
  'showDietBalance',
  'showTrainingBalance',
  'requireExportEncryption',
  'disableMinimumCalories',
  'useBfForCalculations',
  'intuitiveEatingMode',
  'enableFastedDay',
  'includeFiberInCarbs',
  'advancedDataManagement',
  'bleGenerateChartPayload',
  'units',
  'language',
  'anonymousBugReport',
  'notifications',
  'dailyNutritionInsights',
  'workoutInsights',
  'maxAiMemories',
  'nutritionLogHistoryDays',
  'workoutHistoryDays',
  'nutritionDisplay',
  'foodSearchSource',
  'chartTooltipPosition',
  'progressionMode',
  'homeSummaryCard',
] as const satisfies readonly SettingName[];

export type RegisteredSettings = { [K in (typeof REGISTERED_SETTINGS)[number]]: SettingValue<K> };

export type SettingsState = RegisteredSettings & {
  theme: ThemeOption;
  encryptedSecretsRaw: string;
  useOnDeviceAi: boolean;
  navSlot1: NavItemKey;
  navSlot2: NavItemKey;
  navSlot3: NavItemKey;
  conversationContext: 'general' | 'exercise' | 'nutrition';
  showFoodWeightUnits: boolean;
  cycleQuickLogRaw: string;
  appLockScopesRaw: string;
  activeGymId: string;
  homeActionsRaw: string;
  isLoading: boolean;
};

type NonPrimitiveFields<T> = {
  [K in keyof T]-?: T[K] extends boolean | number | string | null ? never : K;
}[keyof T];
const _settingsStateIsFlat: NonPrimitiveFields<SettingsState> extends never ? true : never = true;
void _settingsStateIsFlat;

export const DEFAULT_SETTINGS_STATE: SettingsState = {
  ...defaultSettings(REGISTERED_SETTINGS),
  units: 'metric',
  theme: 'system',
  encryptedSecretsRaw: '',
  useOnDeviceAi: false,
  navSlot1: FOCUS_PRESETS.both.navSlot1,
  navSlot2: FOCUS_PRESETS.both.navSlot2,
  navSlot3: FOCUS_PRESETS.both.navSlot3,
  conversationContext: 'general',
  showFoodWeightUnits: false,
  cycleQuickLogRaw: SETTINGS.cycleQuickLog.defaultValue,
  appLockScopesRaw: '',
  activeGymId: '',
  homeActionsRaw: '',
  isLoading: true,
};
