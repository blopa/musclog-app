import { DEFAULT_CLAUDE_MODEL, DEFAULT_GEMINI_MODEL, DEFAULT_OPENAI_MODEL } from '@/constants/ai';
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
  'useHostedAi',
  'aiProviderOrder',
  'aiFallback',
  'aiImageQuality',
  'aiMealCameraFlow',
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
] as const satisfies readonly SettingName[];

export type RegisteredSettings = { [K in (typeof REGISTERED_SETTINGS)[number]]: SettingValue<K> };

export type SettingsState = RegisteredSettings & {
  units: Units;
  theme: ThemeOption;
  connectHealthData: boolean;
  readHealthData: boolean;
  writeHealthData: boolean;
  anonymousBugReport: boolean;
  googleGeminiApiKey: string;
  googleGeminiModel: string;
  openAiApiKey: string;
  openAiModel: string;
  claudeApiKey: string;
  claudeModel: string;
  localLlmApiKey: string;
  localLlmModel: string;
  localLlmBaseUrl: string;
  enableGoogleGemini: boolean;
  enableOpenAi: boolean;
  enableLocalLlm: boolean;
  dailyNutritionInsights: boolean;
  workoutInsights: boolean;
  notifications: boolean;
  notificationsWorkoutReminders: boolean;
  notificationsActiveWorkout: boolean;
  notificationsNutritionOverview: boolean;
  notificationsMenstrualCycle: boolean;
  notificationsRestTimer: boolean;
  notificationsWorkoutDuration: boolean;
  useOcrBeforeAi: boolean;
  useOnDeviceAi: boolean;
  useMusclogFreeTier: boolean;
  sendFoundationFoodsToLlm: boolean;
  navSlot1: NavItemKey;
  navSlot2: NavItemKey;
  navSlot3: NavItemKey;
  foodSearchSource: FoodSearchSource;
  conversationContext: 'general' | 'exercise' | 'nutrition';
  chartTooltipPosition: ChartTooltipPosition;
  language: string;
  maxAiMemories: number;
  showDailyMoodPrompt: boolean;
  showDailyWaterPrompt: boolean;
  showDailySupplementPrompt: boolean;
  alwaysAllowFoodEditing: boolean;
  showFoodWeightUnits: boolean;
  showWeightPrediction: boolean;
  requireExportEncryption: boolean;
  disableMinimumCalories: boolean;
  useBfForCalculations: boolean;
  intuitiveEatingMode: boolean;
  enableFastedDay: boolean;
  cycleQuickLogRaw: string;
  appLockScopesRaw: string;
  includeFiberInCarbs: boolean;
  progressionMode: ProgressionMode;
  activeGymId: string;
  nutritionDisplay: string;
  advancedDataManagement: boolean;
  bleGenerateChartPayload: boolean;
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
  connectHealthData: false,
  readHealthData: false,
  writeHealthData: false,
  anonymousBugReport: true,
  googleGeminiApiKey: '',
  googleGeminiModel: DEFAULT_GEMINI_MODEL,
  openAiApiKey: '',
  openAiModel: DEFAULT_OPENAI_MODEL,
  claudeApiKey: '',
  claudeModel: DEFAULT_CLAUDE_MODEL,
  localLlmApiKey: '',
  localLlmModel: 'llama3',
  localLlmBaseUrl: 'http://localhost:11434/v1',
  enableGoogleGemini: true,
  enableOpenAi: true,
  enableLocalLlm: false,
  dailyNutritionInsights: false,
  workoutInsights: false,
  notifications: true,
  notificationsWorkoutReminders: false,
  notificationsActiveWorkout: false,
  notificationsNutritionOverview: false,
  notificationsMenstrualCycle: false,
  notificationsRestTimer: false,
  notificationsWorkoutDuration: false,
  useOcrBeforeAi: false,
  useOnDeviceAi: false,
  useMusclogFreeTier: false,
  sendFoundationFoodsToLlm: true,
  navSlot1: FOCUS_PRESETS.both.navSlot1,
  navSlot2: FOCUS_PRESETS.both.navSlot2,
  navSlot3: FOCUS_PRESETS.both.navSlot3,
  foodSearchSource: DEFAULT_FOOD_SEARCH_SOURCE,
  conversationContext: 'general',
  chartTooltipPosition: 'right',
  maxAiMemories: 50,
  showDailyMoodPrompt: true,
  showDailyWaterPrompt: true,
  showDailySupplementPrompt: true,
  alwaysAllowFoodEditing: false,
  showFoodWeightUnits: false,
  showWeightPrediction: true,
  requireExportEncryption: true,
  disableMinimumCalories: false,
  useBfForCalculations: false,
  intuitiveEatingMode: false,
  enableFastedDay: false,
  cycleQuickLogRaw: SETTINGS.cycleQuickLog.defaultValue,
  appLockScopesRaw: '',
  includeFiberInCarbs: true,
  progressionMode: 'reps_first',
  activeGymId: '',
  nutritionDisplay: '11111',
  advancedDataManagement: false,
  bleGenerateChartPayload: false,
  nutritionLogHistoryDays: 'none',
  workoutHistoryDays: 'none',
  homeSummaryCard: 'daily_summary',
  homeActionsRaw: '',
  isLoading: true,
};
