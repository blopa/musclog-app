import { type ReactNode, useSyncExternalStore } from 'react';

import { DEFAULT_CLAUDE_MODEL, DEFAULT_GEMINI_MODEL, DEFAULT_OPENAI_MODEL } from '@/constants/ai';
import { defaultSettings, type SettingName, SETTINGS } from '@/constants/settingDefinitions';
import { DEFAULT_FOOD_SEARCH_SOURCE } from '@/constants/settings';
import type { SettingsContextType } from '@/context/SettingsContext';
import { FOCUS_PRESETS } from '@/utils/trackingFocusPreset';

const DEFAULT_LANG = 'en-US';

const REGISTERED_SETTINGS = [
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
const baseSettings = {
  ...defaultSettings(REGISTERED_SETTINGS),
  language: DEFAULT_LANG,
  units: 'metric',
  theme: 'kinetic-scope',
  connectHealthData: false,
  readHealthData: false,
  writeHealthData: false,
  anonymousBugReport: false,
  googleGeminiApiKey: '',
  googleGeminiModel: DEFAULT_GEMINI_MODEL,
  openAiApiKey: '',
  openAiModel: DEFAULT_OPENAI_MODEL,
  claudeApiKey: '',
  claudeModel: DEFAULT_CLAUDE_MODEL,
  localLlmApiKey: '',
  localLlmModel: 'llama3',
  localLlmBaseUrl: 'http://localhost:11434/v1',
  enableGoogleGemini: false,
  enableOpenAi: false,
  enableLocalLlm: false,
  dailyNutritionInsights: false,
  workoutInsights: false,
  notifications: false,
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
  showFoodWeightUnits: true,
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
  isLoading: false,
} as const;

const defaults: SettingsContextType = {
  ...baseSettings,
  units: 'metric',
  weightUnit: 'kg',
  heightUnit: 'cm',
  themePlated: true,
  themeBackground: true,
  showLoggy: true,
  animatedLoggy: true,
  isAiConfigured: false,
  isAiMealPhotoEnabled: false,
  aiProvider: null,
  aiProviderPriority: [],
  aiUsableProviders: [],
  homeActions: [],
  appLockScopes: [],
  appLockScopesPending: false,
};
let state = defaults;
const listeners = new Set<() => void>();
export function readPreviewSettings() {
  return state;
}

export function subscribePreviewSettings(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function setPreviewSetting(key: string, value: unknown) {
  state = { ...state, [key]: value };
  if (key === 'units') {
    state = {
      ...state,
      weightUnit: value === 'imperial' ? 'lbs' : 'kg',
      heightUnit: value === 'imperial' ? 'in' : 'cm',
    };
  }

  listeners.forEach((listener) => listener());
}

export function useSettings() {
  return useSyncExternalStore(subscribePreviewSettings, readPreviewSettings, readPreviewSettings);
}

export const useSettingsContext = useSettings;
export function SettingsProvider({ children }: { children: ReactNode }) {
  return children;
}
