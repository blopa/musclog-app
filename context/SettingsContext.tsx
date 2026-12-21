import { Q } from '@nozbe/watermelondb';
import { createContext, ReactNode, useContext, useEffect, useMemo, useState } from 'react';

import {
  type AiProviderKind,
  DEFAULT_CLAUDE_MODEL,
  DEFAULT_GEMINI_MODEL,
  DEFAULT_OPENAI_MODEL,
} from '@/constants/ai';
import { type HomeActionKey, parseHomeActions } from '@/constants/homeActions';
import { isStaticExport } from '@/constants/platform';
import {
  defaultSettings,
  readFoodWeightUnits,
  readSetting,
  readSettings,
  type SettingName,
  SETTINGS,
  type SettingValue,
} from '@/constants/settingDefinitions';
import {
  ADVANCED_DATA_MANAGEMENT_SETTING_TYPE,
  ALWAYS_ALLOW_FOOD_EDITING_SETTING_TYPE,
  ANONYMOUS_BUG_REPORT_SETTING_TYPE,
  type AppLockScope,
  BLE_GENERATE_CHART_PAYLOAD_SETTING_TYPE,
  CHART_TOOLTIP_POSITION_SETTING_TYPE,
  type ChartTooltipPosition,
  CLAUDE_API_KEY_SETTING_TYPE,
  CONNECT_HEALTH_DATA_SETTING_TYPE,
  CONVERSATION_CONTEXT,
  DAILY_NUTRITION_INSIGHTS_SETTING_TYPE,
  DEFAULT_FOOD_SEARCH_SOURCE,
  DISABLE_MINIMUM_CALORIES_SETTING_TYPE,
  ENABLE_FASTED_DAY_SETTING_TYPE,
  ENABLE_GOOGLE_GEMINI_SETTING_TYPE,
  ENABLE_LOCAL_LLM_SETTING_TYPE,
  ENABLE_OPENAI_SETTING_TYPE,
  FOOD_SEARCH_SOURCE_SETTING_TYPE,
  type FoodSearchSource,
  GOOGLE_GEMINI_API_KEY_SETTING_TYPE,
  GOOGLE_GEMINI_MODEL_SETTING_TYPE,
  HOME_ACTIONS_SETTING_TYPE,
  HOME_SUMMARY_CARD_SETTING_TYPE,
  type HomeSummaryCard,
  INCLUDE_FIBER_IN_CARBS_SETTING_TYPE,
  INTUITIVE_EATING_MODE_SETTING_TYPE,
  LANGUAGE_SETTING_TYPE,
  LOCAL_LLM_API_KEY_SETTING_TYPE,
  LOCAL_LLM_BASE_URL_SETTING_TYPE,
  LOCAL_LLM_MODEL_SETTING_TYPE,
  MAX_AI_MEMORIES_SETTING_TYPE,
  NAV_SLOT_1_SETTING_TYPE,
  NAV_SLOT_2_SETTING_TYPE,
  NAV_SLOT_3_SETTING_TYPE,
  type NavItemKey,
  normalizeFoodSearchSource,
  NOTIFICATIONS_ACTIVE_WORKOUT_SETTING_TYPE,
  NOTIFICATIONS_MENSTRUAL_CYCLE_SETTING_TYPE,
  NOTIFICATIONS_NUTRITION_OVERVIEW_SETTING_TYPE,
  NOTIFICATIONS_REST_TIMER_SETTING_TYPE,
  NOTIFICATIONS_SETTING_TYPE,
  NOTIFICATIONS_WORKOUT_DURATION_SETTING_TYPE,
  NOTIFICATIONS_WORKOUT_REMINDERS_SETTING_TYPE,
  NUTRITION_DISPLAY_SETTING_TYPE,
  NUTRITION_LOG_HISTORY_DAYS_SETTING_TYPE,
  type NutritionLogHistoryDays,
  OPENAI_API_KEY_SETTING_TYPE,
  OPENAI_MODEL_SETTING_TYPE,
  PROGRESSION_MODE_SETTING_TYPE,
  type ProgressionMode,
  READ_HEALTH_DATA_SETTING_TYPE,
  REQUIRE_EXPORT_ENCRYPTION_SETTING_TYPE,
  SEND_FOUNDATION_FOODS_TO_LLM_SETTING_TYPE,
  SHOW_DAILY_MOOD_PROMPT_SETTING_TYPE,
  SHOW_DAILY_SUPPLEMENT_PROMPT_SETTING_TYPE,
  SHOW_DAILY_WATER_PROMPT_SETTING_TYPE,
  SHOW_WEIGHT_PREDICTION_SETTING_TYPE,
  THEME_SETTING_TYPE,
  type ThemeOption,
  type Units,
  UNITS_SETTING_TYPE,
  USE_BF_FOR_CALCULATIONS_SETTING_TYPE,
  USE_MUSCLOG_FREE_TIER_SETTING_TYPE,
  USE_OCR_BEFORE_AI_SETTING_TYPE,
  USE_ON_DEVICE_AI_SETTING_TYPE,
  WORKOUT_HISTORY_DAYS_SETTING_TYPE,
  WORKOUT_INSIGHTS_SETTING_TYPE,
  type WorkoutHistoryDays,
  WRITE_HEALTH_DATA_SETTING_TYPE,
} from '@/constants/settings';
import { database } from '@/database';
import { isDbReady, waitForDbReady } from '@/database/dbReady';
import Setting from '@/database/models/Setting';
import { SettingsService } from '@/database/services/SettingsService';
import { useOnDeviceStatus } from '@/hooks/useOnDeviceStatus';
import { DEFAULT_LANG } from '@/lang/lang';
import { getInstallLook } from '@/services/installTheme';
import { refreshOnDeviceStatus } from '@/services/localModels/onDeviceStatusStore';
import { resolveClaudeModel, resolveGeminiModel, resolveOpenAiModel } from '@/utils/aiModels';
import { parseAiProviderOrder, usableProvidersInOrder } from '@/utils/aiProviderOrder';
import { setHapticFeedbackEnabled } from '@/utils/feedbackHaptics';
import { effectiveUseMusclogGateway } from '@/utils/musclogGatewayAvailability';
import { isPremiumUiEnabled } from '@/utils/premium/premiumUiFlag';
import {
  getSettingsMirror,
  type MirroredSettings,
  recordSettingsMirror,
} from '@/utils/settingsMirror';
import { normalizeThemeOption } from '@/utils/themeSelection';
import { FOCUS_PRESETS } from '@/utils/trackingFocusPreset';
import { getDefaultUnits, getHeightUnit, getWeightUnit } from '@/utils/units';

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

type RegisteredSettings = { [K in (typeof REGISTERED_SETTINGS)[number]]: SettingValue<K> };

type SettingsState = RegisteredSettings & {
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

const DEFAULT_STATE: SettingsState = {
  ...defaultSettings(REGISTERED_SETTINGS),
  language: DEFAULT_LANG,
  units: getDefaultUnits(),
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
  showFoodWeightUnits: getDefaultUnits() === 'imperial',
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

function mirroredSettingsOf(state: SettingsState): MirroredSettings {
  return {
    theme: state.theme,
    themePlated: state.themePlated,
    themeBackground: state.themeBackground,
    language: state.language,
    units: state.units,
    appLockScopesRaw: state.appLockScopesRaw,
    trackingFocus: state.trackingFocus,
  };
}

function buildSettingsMap(settings: Setting[]): Map<string, string> {
  const best = new Map<string, { value: string; updatedAt: number }>();
  for (const s of settings) {
    const existing = best.get(s.type);
    if (!existing || s.updatedAt > existing.updatedAt) {
      best.set(s.type, { value: s.value, updatedAt: s.updatedAt });
    }
  }

  const result = new Map<string, string>();
  for (const [type, { value }] of best) {
    result.set(type, value);
  }

  return result;
}

function getString(map: Map<string, string>, type: string, defaultVal = ''): string {
  return map.get(type) ?? defaultVal;
}

function getBoolean(map: Map<string, string>, type: string, defaultVal = false): boolean {
  const v = map.get(type);
  if (v === undefined) {
    return defaultVal;
  }

  return v === 'true';
}

function getNumber(map: Map<string, string>, type: string, defaultVal = 0): number {
  const v = map.get(type);
  if (v === undefined) {
    return defaultVal;
  }

  return parseInt(v, 10) || defaultVal;
}

function deriveStateFromMap(map: Map<string, string>): SettingsState {
  const rawTheme = getString(map, THEME_SETTING_TYPE);
  const theme = normalizeThemeOption(rawTheme);

  const rawUnits = getString(map, UNITS_SETTING_TYPE);
  let units: Units;
  if (rawUnits === '1') {
    units = 'imperial';
  } else if (rawUnits === '0') {
    units = 'metric';
  } else {
    units = getDefaultUnits();
  }

  const rawNavSlot1 = getString(map, NAV_SLOT_1_SETTING_TYPE);
  const rawNavSlot2 = getString(map, NAV_SLOT_2_SETTING_TYPE);
  const rawNavSlot3 = getString(map, NAV_SLOT_3_SETTING_TYPE);
  const rawFoodSearchSource = map.get(FOOD_SEARCH_SOURCE_SETTING_TYPE);
  const rawNutritionLogHistoryDays = getString(map, NUTRITION_LOG_HISTORY_DAYS_SETTING_TYPE);
  const rawWorkoutHistoryDays = getString(map, WORKOUT_HISTORY_DAYS_SETTING_TYPE);
  const rawConversationContext = getString(map, CONVERSATION_CONTEXT);
  const rawChartTooltipPosition = getString(map, CHART_TOOLTIP_POSITION_SETTING_TYPE);
  const language = getString(map, LANGUAGE_SETTING_TYPE, DEFAULT_LANG);
  const maxAiMemories = getNumber(map, MAX_AI_MEMORIES_SETTING_TYPE, 50);
  const rawProgressionMode = getString(map, PROGRESSION_MODE_SETTING_TYPE);
  const progressionMode: ProgressionMode =
    rawProgressionMode === 'weight_first' ? 'weight_first' : 'reps_first';
  const rawHomeSummaryCard = getString(map, HOME_SUMMARY_CARD_SETTING_TYPE);
  const homeSummaryCard: HomeSummaryCard =
    rawHomeSummaryCard === 'weekly_streak' ? 'weekly_streak' : 'daily_summary';

  return {
    ...readSettings(map, REGISTERED_SETTINGS),
    language,
    units,
    theme,
    connectHealthData: getBoolean(map, CONNECT_HEALTH_DATA_SETTING_TYPE),
    readHealthData: getBoolean(map, READ_HEALTH_DATA_SETTING_TYPE),
    writeHealthData: getBoolean(map, WRITE_HEALTH_DATA_SETTING_TYPE),
    anonymousBugReport: getBoolean(map, ANONYMOUS_BUG_REPORT_SETTING_TYPE, true),
    googleGeminiApiKey: getString(map, GOOGLE_GEMINI_API_KEY_SETTING_TYPE),
    googleGeminiModel: resolveGeminiModel(
      getString(map, GOOGLE_GEMINI_MODEL_SETTING_TYPE, DEFAULT_GEMINI_MODEL)
    ),
    openAiApiKey: getString(map, OPENAI_API_KEY_SETTING_TYPE),
    openAiModel: resolveOpenAiModel(
      getString(map, OPENAI_MODEL_SETTING_TYPE, DEFAULT_OPENAI_MODEL)
    ),
    claudeApiKey: getString(map, CLAUDE_API_KEY_SETTING_TYPE),
    claudeModel: resolveClaudeModel(readSetting(map, SETTINGS.claudeModel)),
    localLlmApiKey: getString(map, LOCAL_LLM_API_KEY_SETTING_TYPE),
    localLlmModel: getString(map, LOCAL_LLM_MODEL_SETTING_TYPE, 'llama3'),
    localLlmBaseUrl: getString(map, LOCAL_LLM_BASE_URL_SETTING_TYPE, 'http://localhost:11434/v1'),
    enableGoogleGemini: getBoolean(map, ENABLE_GOOGLE_GEMINI_SETTING_TYPE, true),
    enableOpenAi: getBoolean(map, ENABLE_OPENAI_SETTING_TYPE, true),
    enableLocalLlm: getBoolean(map, ENABLE_LOCAL_LLM_SETTING_TYPE, false),
    dailyNutritionInsights: getBoolean(map, DAILY_NUTRITION_INSIGHTS_SETTING_TYPE, false),
    workoutInsights: getBoolean(map, WORKOUT_INSIGHTS_SETTING_TYPE),
    notifications: getBoolean(map, NOTIFICATIONS_SETTING_TYPE, true),
    notificationsWorkoutReminders: getBoolean(map, NOTIFICATIONS_WORKOUT_REMINDERS_SETTING_TYPE),
    notificationsActiveWorkout: getBoolean(map, NOTIFICATIONS_ACTIVE_WORKOUT_SETTING_TYPE),
    notificationsNutritionOverview: getBoolean(map, NOTIFICATIONS_NUTRITION_OVERVIEW_SETTING_TYPE),
    notificationsMenstrualCycle: getBoolean(map, NOTIFICATIONS_MENSTRUAL_CYCLE_SETTING_TYPE),
    notificationsRestTimer: getBoolean(map, NOTIFICATIONS_REST_TIMER_SETTING_TYPE),
    notificationsWorkoutDuration: getBoolean(map, NOTIFICATIONS_WORKOUT_DURATION_SETTING_TYPE),
    useOcrBeforeAi: getBoolean(map, USE_OCR_BEFORE_AI_SETTING_TYPE),
    useOnDeviceAi: getBoolean(map, USE_ON_DEVICE_AI_SETTING_TYPE, false),
    useMusclogFreeTier: getBoolean(map, USE_MUSCLOG_FREE_TIER_SETTING_TYPE, false),
    sendFoundationFoodsToLlm: getBoolean(map, SEND_FOUNDATION_FOODS_TO_LLM_SETTING_TYPE, true),
    navSlot1: (rawNavSlot1 as NavItemKey) || FOCUS_PRESETS.both.navSlot1,
    navSlot2: (rawNavSlot2 as NavItemKey) || FOCUS_PRESETS.both.navSlot2,
    navSlot3: (rawNavSlot3 as NavItemKey) || FOCUS_PRESETS.both.navSlot3,
    foodSearchSource: normalizeFoodSearchSource(rawFoodSearchSource),
    conversationContext:
      (rawConversationContext as 'general' | 'exercise' | 'nutrition') || 'general',
    chartTooltipPosition: (rawChartTooltipPosition as ChartTooltipPosition) || 'right',
    maxAiMemories,
    showDailyMoodPrompt: getBoolean(map, SHOW_DAILY_MOOD_PROMPT_SETTING_TYPE, true),
    showDailyWaterPrompt: getBoolean(map, SHOW_DAILY_WATER_PROMPT_SETTING_TYPE, true),
    showDailySupplementPrompt: getBoolean(map, SHOW_DAILY_SUPPLEMENT_PROMPT_SETTING_TYPE, true),
    alwaysAllowFoodEditing: getBoolean(map, ALWAYS_ALLOW_FOOD_EDITING_SETTING_TYPE, false),
    showFoodWeightUnits: readFoodWeightUnits(map, units),
    showWeightPrediction: getBoolean(map, SHOW_WEIGHT_PREDICTION_SETTING_TYPE, true),
    requireExportEncryption: getBoolean(map, REQUIRE_EXPORT_ENCRYPTION_SETTING_TYPE, true),
    disableMinimumCalories: getBoolean(map, DISABLE_MINIMUM_CALORIES_SETTING_TYPE, false),
    useBfForCalculations: getBoolean(map, USE_BF_FOR_CALCULATIONS_SETTING_TYPE, false),
    intuitiveEatingMode: getBoolean(map, INTUITIVE_EATING_MODE_SETTING_TYPE, false),
    enableFastedDay: getBoolean(map, ENABLE_FASTED_DAY_SETTING_TYPE, false),
    cycleQuickLogRaw: readSetting(map, SETTINGS.cycleQuickLog),
    appLockScopesRaw: map.get(SETTINGS.appLockScopes.type) ?? '',
    includeFiberInCarbs: getBoolean(map, INCLUDE_FIBER_IN_CARBS_SETTING_TYPE, true),
    progressionMode,
    activeGymId: readSetting(map, SETTINGS.activeGymId) ?? '',
    nutritionDisplay: getString(map, NUTRITION_DISPLAY_SETTING_TYPE, '11111'),
    advancedDataManagement: getBoolean(map, ADVANCED_DATA_MANAGEMENT_SETTING_TYPE, false),
    bleGenerateChartPayload: getBoolean(map, BLE_GENERATE_CHART_PAYLOAD_SETTING_TYPE, false),
    nutritionLogHistoryDays: (rawNutritionLogHistoryDays as NutritionLogHistoryDays) || 'none',
    workoutHistoryDays: (rawWorkoutHistoryDays as WorkoutHistoryDays) || 'none',
    homeSummaryCard,
    homeActionsRaw: map.get(HOME_ACTIONS_SETTING_TYPE) ?? '',
    isLoading: false,
  };
}

export type SettingsContextType = Omit<SettingsState, 'homeActionsRaw' | 'appLockScopesRaw'> & {
  weightUnit: 'kg' | 'lbs';
  heightUnit: 'cm' | 'in';
  isAiConfigured: boolean;
  isAiMealPhotoEnabled: boolean;
  aiProvider: AiProviderKind | null;
  aiProviderPriority: readonly AiProviderKind[];
  aiUsableProviders: readonly AiProviderKind[];
  homeActions: readonly HomeActionKey[];
  appLockScopes: readonly AppLockScope[];
  appLockScopesPending: boolean;
};

const SettingsContext = createContext<SettingsContextType | undefined>(undefined);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<SettingsState>(() => ({
    ...DEFAULT_STATE,
    ...getInstallLook(),
    ...getSettingsMirror(),
  }));
  const [lockScopesUnknownAtMount] = useState(() => getSettingsMirror() === null && isDbReady());
  const [canReadSettingsDb, setCanReadSettingsDb] = useState(false);
  const [decryptedApiKeys, setDecryptedApiKeys] = useState({
    googleGeminiApiKey: '',
    openAiApiKey: '',
    claudeApiKey: '',
    localLlmApiKey: '',
  });

  useEffect(() => {
    if (isStaticExport) {
      // eslint-disable-next-line react-hooks/set-state-in-effect, react-you-might-not-need-an-effect/no-initialize-state -- the exported HTML must render the same loading state as the browser's first render, so the static export leaves loading only after mount
      setState((prev) => ({ ...prev, isLoading: false }));
      return;
    }

    let cancelled = false;
    let subscription: { unsubscribe: () => void } | undefined;

    async function subscribeWhenDbReady() {
      try {
        await waitForDbReady();
        if (cancelled) {
          return;
        }

        setCanReadSettingsDb(true);
        const query = database.get<Setting>('settings').query(Q.where('deleted_at', Q.eq(null)));
        subscription = query.observeWithColumns(['value']).subscribe({
          next: (settings) => {
            const next = deriveStateFromMap(buildSettingsMap(settings));
            recordSettingsMirror(mirroredSettingsOf(next));
            setState((prev) => {
              const keys = Object.keys(next) as (keyof SettingsState)[];
              const hasChanged = keys.some((k) => prev[k] !== next[k]);
              return hasChanged ? next : prev;
            });
          },
          error: () => {
            if (!cancelled) {
              setState((prev) => ({ ...prev, isLoading: false }));
            }
          },
        });
      } catch {
        if (!cancelled) {
          setState((prev) => ({ ...prev, isLoading: false }));
        }
      }
    }

    void subscribeWhenDbReady();

    return () => {
      cancelled = true;
      subscription?.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (state.isLoading || !canReadSettingsDb) {
      return;
    }

    let cancelled = false;
    Promise.all([
      SettingsService.getGoogleGeminiApiKey(),
      SettingsService.getOpenAiApiKey(),
      SettingsService.getClaudeApiKey(),
      SettingsService.getLocalLlmApiKey(),
    ])
      .then(([gemini, openAi, claude, localLlm]) => {
        if (!cancelled) {
          setDecryptedApiKeys({
            googleGeminiApiKey: gemini,
            openAiApiKey: openAi,
            claudeApiKey: claude,
            localLlmApiKey: localLlm,
          });
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [
    state.googleGeminiApiKey,
    state.openAiApiKey,
    state.claudeApiKey,
    state.localLlmApiKey,
    state.isLoading,
    canReadSettingsDb,
  ]);

  const hostedOn = isPremiumUiEnabled() && state.useHostedAi;

  const aiProviderPriority = useMemo(
    () => parseAiProviderOrder(state.aiProviderOrder),
    [state.aiProviderOrder]
  );

  const aiUsableProviders = useMemo<readonly AiProviderKind[]>(() => {
    const usable: Record<AiProviderKind, boolean> = {
      hosted: hostedOn,
      gateway: effectiveUseMusclogGateway(state.useMusclogFreeTier),
      'on-device': state.useOnDeviceAi,
      local: state.enableLocalLlm && state.localLlmBaseUrl.trim() !== '',
      gemini: state.enableGoogleGemini && decryptedApiKeys.googleGeminiApiKey.trim() !== '',
      openai: state.enableOpenAi && decryptedApiKeys.openAiApiKey.trim() !== '',
      claude: state.enableClaude && decryptedApiKeys.claudeApiKey.trim() !== '',
    };

    return usableProvidersInOrder(aiProviderPriority, usable);
  }, [
    aiProviderPriority,
    hostedOn,
    state.useMusclogFreeTier,
    state.useOnDeviceAi,
    state.enableLocalLlm,
    state.localLlmBaseUrl,
    state.enableGoogleGemini,
    decryptedApiKeys.googleGeminiApiKey,
    state.enableOpenAi,
    decryptedApiKeys.openAiApiKey,
    state.enableClaude,
    decryptedApiKeys.claudeApiKey,
  ]);

  const aiProvider = aiUsableProviders[0] ?? null;
  const isAiConfigured = aiProvider !== null;

  // Apple's system model takes no images, so photo features are off when it would answer. The
  // downloaded model reads photos once its projector is installed. Hosted takes photos: /v1/config
  // decides at call time.
  const onDeviceStatus = useOnDeviceStatus();
  const isAiMealPhotoEnabled =
    aiProvider !== null && (aiProvider !== 'on-device' || onDeviceStatus.capabilities.vision);

  useEffect(() => {
    if (!state.isLoading && state.useOnDeviceAi) {
      void refreshOnDeviceStatus();
    }
  }, [state.isLoading, state.useOnDeviceAi, state.onDeviceEngine]);

  useEffect(() => {
    setHapticFeedbackEnabled(state.hapticFeedback);
  }, [state.hapticFeedback]);

  const homeActions = useMemo(() => parseHomeActions(state.homeActionsRaw), [state.homeActionsRaw]);

  const appLockScopes = useMemo(
    () => SETTINGS.appLockScopes.parse(state.appLockScopesRaw),
    [state.appLockScopesRaw]
  );

  const appLockScopesPending = lockScopesUnknownAtMount && state.isLoading;

  const value = useMemo(() => {
    const {
      homeActionsRaw: _homeActionsRaw,
      appLockScopesRaw: _appLockScopesRaw,
      ...publicState
    } = state;

    return {
      ...publicState,
      googleGeminiApiKey: decryptedApiKeys.googleGeminiApiKey,
      openAiApiKey: decryptedApiKeys.openAiApiKey,
      claudeApiKey: decryptedApiKeys.claudeApiKey,
      localLlmApiKey: decryptedApiKeys.localLlmApiKey,
      homeActions,
      appLockScopes,
      appLockScopesPending,
      aiProviderPriority,
      aiUsableProviders,
      isAiConfigured,
      isAiMealPhotoEnabled,
      aiProvider,
      weightUnit: getWeightUnit(state.units),
      heightUnit: getHeightUnit(state.units),
    };
  }, [
    state,
    decryptedApiKeys,
    homeActions,
    appLockScopes,
    appLockScopesPending,
    aiProviderPriority,
    aiUsableProviders,
    isAiConfigured,
    isAiMealPhotoEnabled,
    aiProvider,
  ]);

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettingsContext(): SettingsContextType {
  const context = useContext(SettingsContext);
  if (context === undefined) {
    throw new Error('useSettingsContext must be used within a SettingsProvider');
  }

  return context;
}
