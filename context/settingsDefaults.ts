import {
  defaultSettings,
  type SettingName,
  SETTINGS,
  type SettingValue,
} from '@/constants/settingDefinitions';
import {
  type ChartTooltipPosition,
  DEFAULT_FOOD_SEARCH_SOURCE,
  type FoodSearchSource,
  type HomeSummaryCard,
  type NavItemKey,
  type NutritionLogHistoryDays,
  type ProgressionMode,
  type ThemeOption,
  type Units,
  type WorkoutHistoryDays,
} from '@/constants/settings';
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
] as const satisfies readonly SettingName[];

export type RegisteredSettings = { [K in (typeof REGISTERED_SETTINGS)[number]]: SettingValue<K> };

export type SettingsState = RegisteredSettings & {
  units: Units;
  theme: ThemeOption;
  anonymousBugReport: boolean;
  encryptedSecretsRaw: string;
  dailyNutritionInsights: boolean;
  workoutInsights: boolean;
  notifications: boolean;
  useOnDeviceAi: boolean;
  navSlot1: NavItemKey;
  navSlot2: NavItemKey;
  navSlot3: NavItemKey;
  foodSearchSource: FoodSearchSource;
  conversationContext: 'general' | 'exercise' | 'nutrition';
  chartTooltipPosition: ChartTooltipPosition;
  language: string;
  maxAiMemories: number;
  showFoodWeightUnits: boolean;
  cycleQuickLogRaw: string;
  appLockScopesRaw: string;
  progressionMode: ProgressionMode;
  activeGymId: string;
  nutritionDisplay: string;
  nutritionLogHistoryDays: NutritionLogHistoryDays;
  workoutHistoryDays: WorkoutHistoryDays;
  homeSummaryCard: HomeSummaryCard;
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
  language: 'en-US',
  units: 'metric',
  theme: 'system',
  anonymousBugReport: true,
  encryptedSecretsRaw: '',
  dailyNutritionInsights: false,
  workoutInsights: false,
  notifications: true,
  useOnDeviceAi: false,
  navSlot1: FOCUS_PRESETS.both.navSlot1,
  navSlot2: FOCUS_PRESETS.both.navSlot2,
  navSlot3: FOCUS_PRESETS.both.navSlot3,
  foodSearchSource: DEFAULT_FOOD_SEARCH_SOURCE,
  conversationContext: 'general',
  chartTooltipPosition: 'right',
  maxAiMemories: 50,
  showFoodWeightUnits: false,
  cycleQuickLogRaw: SETTINGS.cycleQuickLog.defaultValue,
  appLockScopesRaw: '',
  progressionMode: 'reps_first',
  activeGymId: '',
  nutritionDisplay: '11111',
  nutritionLogHistoryDays: 'none',
  workoutHistoryDays: 'none',
  homeSummaryCard: 'daily_summary',
  homeActionsRaw: '',
  isLoading: true,
};
