import { AI_PROVIDER_KINDS } from '@/constants/ai';
import { CONVERSATION_CONTEXTS, type ConversationContext } from '@/constants/chat';
import {
  type CoachPersonaId,
  type CustomCoachPersona,
  parseCoachPersonaId,
  parseCustomPersona,
  serializeCustomPersona,
} from '@/constants/coachPersonas';
import {
  DEFAULT_HOME_ACTIONS,
  type HomeActionKey,
  MAX_HOME_ACTIONS,
  parseHomeActions,
} from '@/constants/homeActions';
import { parsePromptLanguage, type PromptLanguage } from '@/constants/promptLanguages';
import { DEFAULT_REST_SECONDS } from '@/constants/restTimer';
import {
  ACTIVE_GYM_ID_SETTING_TYPE,
  ADVANCED_DATA_MANAGEMENT_SETTING_TYPE,
  AI_CONSENT_RECORDS_SETTING_TYPE,
  AI_FALLBACK_SETTING_TYPE,
  AI_IMAGE_QUALITY_SETTING_TYPE,
  AI_MEAL_CAMERA_FLOW_SETTING_TYPE,
  AI_PROMPT_LANGUAGE_SETTING_TYPE,
  AI_PROVIDER_ORDER_SETTING_TYPE,
  type AiMealCameraFlow,
  ALL_IN_ONE_CAMERA_SETTING_TYPE,
  ALWAYS_ALLOW_FOOD_EDITING_SETTING_TYPE,
  ANIMATED_LOGGY_SETTING_TYPE,
  ANONYMOUS_BUG_REPORT_SETTING_TYPE,
  APP_LOCK_SCOPES_SETTING_TYPE,
  type AppLockScope,
  AUTO_START_REST_TIMER_SETTING_TYPE,
  AUTO_UPDATE_AI_MODELS_SETTING_TYPE,
  BLE_GENERATE_CHART_PAYLOAD_SETTING_TYPE,
  CHART_TOOLTIP_POSITION_SETTING_TYPE,
  type ChartTooltipPosition,
  CLAUDE_API_KEY_SETTING_TYPE,
  CLAUDE_MODEL_SETTING_TYPE,
  COACH_CUSTOM_PERSONA_SETTING_TYPE,
  COACH_PERSONA_SETTING_TYPE,
  COMEBACK_STATE_SETTING_TYPE,
  CONNECT_HEALTH_DATA_SETTING_TYPE,
  CONVERSATION_CONTEXT,
  CYCLE_NOTIFICATION_STYLE_SETTING_TYPE,
  CYCLE_PIN_SUGGESTED_SETTING_TYPE,
  CYCLE_QUICK_LOG_SETTING_TYPE,
  CYCLE_SHOW_FERTILITY_SETTING_TYPE,
  CYCLE_SHOW_PREDICTIONS_SETTING_TYPE,
  CYCLE_VARIABILITY_HINT_SETTING_TYPE,
  type CycleNotificationStyle,
  DAILY_NUTRITION_INSIGHTS_SETTING_TYPE,
  DAY_START_MINUTES_SETTING_TYPE,
  DEFAULT_FOOD_QUICK_ACTIONS,
  DEFAULT_FOOD_SEARCH_SOURCE,
  DEFAULT_REST_SECONDS_SETTING_TYPE,
  DISABLE_MINIMUM_CALORIES_SETTING_TYPE,
  ENABLE_CLAUDE_SETTING_TYPE,
  ENABLE_FASTED_DAY_SETTING_TYPE,
  ENABLE_GOOGLE_GEMINI_SETTING_TYPE,
  ENABLE_LOCAL_LLM_SETTING_TYPE,
  ENABLE_OPENAI_SETTING_TYPE,
  ENERGY_UNIT_SETTING_TYPE,
  type EnergyUnit,
  FOOD_DIARY_COMPACT_SETTING_TYPE,
  FOOD_DIARY_GROUPING_SETTING_TYPE,
  FOOD_QUICK_ACTIONS_SETTING_TYPE,
  FOOD_SEARCH_SOURCE_SETTING_TYPE,
  type FoodDiaryGrouping,
  type FoodSearchSource,
  FRESH_START_STATE_SETTING_TYPE,
  GOOGLE_GEMINI_API_KEY_SETTING_TYPE,
  GOOGLE_GEMINI_MODEL_SETTING_TYPE,
  GUEST_USERNAME_SETTING_TYPE,
  HAPTIC_FEEDBACK_SETTING_TYPE,
  HOME_ACTIONS_SETTING_TYPE,
  HOME_BALANCE_SCORES_SETTING_TYPE,
  HOME_HEATMAP_LAYOUT_SETTING_TYPE,
  HOME_HEATMAPS_SETTING_TYPE,
  HOME_SUMMARY_CARD_SETTING_TYPE,
  type HomeBalanceScores,
  type HomeHeatmapLayout,
  type HomeHeatmaps,
  type HomeSummaryCard,
  INCLUDE_FIBER_IN_CARBS_SETTING_TYPE,
  INTUITIVE_EATING_MODE_SETTING_TYPE,
  LABEL_ENERGY_UNIT_SETTING_TYPE,
  type LabelEnergyUnitChoice,
  LANGUAGE_SETTING_TYPE,
  LOCAL_LLM_API_KEY_SETTING_TYPE,
  LOCAL_LLM_BASE_URL_SETTING_TYPE,
  LOCAL_LLM_HEADERS_SETTING_TYPE,
  LOCAL_LLM_MODEL_SETTING_TYPE,
  MAX_AI_MEMORIES_SETTING_TYPE,
  NAV_CENTER_ACTION_SETTING_TYPE,
  NAV_ITEM_KEYS,
  NAV_SLOT_1_SETTING_TYPE,
  NAV_SLOT_2_SETTING_TYPE,
  NAV_SLOT_3_SETTING_TYPE,
  type NavCenterAction,
  type NavItemKey,
  normalizeFoodSearchSource,
  NOTIFICATIONS_ACTIVE_WORKOUT_SETTING_TYPE,
  NOTIFICATIONS_MENSTRUAL_CYCLE_SETTING_TYPE,
  NOTIFICATIONS_NUTRITION_OVERVIEW_SETTING_TYPE,
  NOTIFICATIONS_REST_TIMER_SETTING_TYPE,
  NOTIFICATIONS_SETTING_TYPE,
  NOTIFICATIONS_WEEKLY_REVIEW_SETTING_TYPE,
  NOTIFICATIONS_WORKOUT_DURATION_SETTING_TYPE,
  NOTIFICATIONS_WORKOUT_REMINDERS_SETTING_TYPE,
  NUTRITION_DISPLAY_SETTING_TYPE,
  NUTRITION_LOG_HISTORY_DAYS_SETTING_TYPE,
  type NutritionLogHistoryDays,
  ON_DEVICE_ENGINE_SETTING_TYPE,
  OPENAI_API_KEY_SETTING_TYPE,
  OPENAI_MODEL_SETTING_TYPE,
  parseAiMealCameraFlow,
  parseAppLockScopes,
  parseChartTooltipPosition,
  parseCycleNotificationStyle,
  parseEnergyUnit,
  parseFoodDiaryGrouping,
  parseFoodQuickActions,
  parseHistoryDays,
  parseHomeBalanceScores,
  parseHomeHeatmapLayout,
  parseHomeHeatmaps,
  parseHomeSummaryCard,
  parseLabelEnergyUnitChoice,
  parseNavCenterAction,
  parseProgressionMode,
  parseRestAlertSound,
  parseRestHapticStrength,
  parseRestHeadsUpSeconds,
  parseSpeechEngineChoice,
  parseSpeechLocalModelChoice,
  parseVoiceAutoSendSeconds,
  parseWorkoutAutonomy,
  PREMIUM_CONSENT_VERSION_SETTING_TYPE,
  PROGRESSION_MODE_SETTING_TYPE,
  type ProgressionMode,
  READ_HEALTH_BODY_METRICS_SETTING_TYPE,
  READ_HEALTH_DATA_SETTING_TYPE,
  READ_HEALTH_NUTRITION_SETTING_TYPE,
  REQUIRE_EXPORT_ENCRYPTION_SETTING_TYPE,
  REST_ALERT_SOUND_SETTING_TYPE,
  REST_GAME_SETTING_TYPE,
  REST_HAPTIC_STRENGTH_SETTING_TYPE,
  REST_HEADS_UP_SECONDS_SETTING_TYPE,
  REST_TIMER_HAPTICS_SETTING_TYPE,
  type RestAlertSound,
  type RestHapticStrength,
  type RestHeadsUpSeconds,
  REVIEW_WEEKDAY_SETTING_TYPE,
  SEND_FOUNDATION_FOODS_TO_LLM_SETTING_TYPE,
  SENSOR_AUTO_CONNECT_SETTING_TYPE,
  serializeAppLockScopes,
  serializeFoodQuickActions,
  SETUP_NUDGES_DISMISSED_SETTING_TYPE,
  SHOW_DAILY_MOOD_PROMPT_SETTING_TYPE,
  SHOW_DAILY_SUPPLEMENT_PROMPT_SETTING_TYPE,
  SHOW_DAILY_WATER_PROMPT_SETTING_TYPE,
  SHOW_DIET_BALANCE_SETTING_TYPE,
  SHOW_FOOD_WEIGHT_UNITS_SETTING_TYPE,
  SHOW_HOME_STEPS_SETTING_TYPE,
  SHOW_LOGGY_SETTING_TYPE,
  SHOW_TRAINING_BALANCE_SETTING_TYPE,
  SHOW_WEIGHT_PREDICTION_SETTING_TYPE,
  SPEECH_ENGINE_SETTING_TYPE,
  SPEECH_LOCAL_MODEL_SETTING_TYPE,
  type SpeechEngineChoice,
  type SpeechLocalModelChoice,
  THEME_BACKGROUND_SETTING_TYPE,
  THEME_PLATED_SETTING_TYPE,
  THEME_SETTING_TYPE,
  type ThemeOption,
  TRACKING_FOCUS_SETTING_TYPE,
  TRAINING_BALANCE_EXCLUDED_GROUPS_SETTING_TYPE,
  type Units,
  UNITS_SETTING_TYPE,
  USE_BF_FOR_CALCULATIONS_SETTING_TYPE,
  USE_HOSTED_AI_SETTING_TYPE,
  USE_MUSCLOG_FREE_TIER_SETTING_TYPE,
  USE_OCR_BEFORE_AI_SETTING_TYPE,
  USE_ON_DEVICE_AI_SETTING_TYPE,
  USE_THINKING_MODE_SETTING_TYPE,
  VOICE_AUTO_SEND_SECONDS_SETTING_TYPE,
  VOICE_COMMAND_TOOLS_SETTING_TYPE,
  type VoiceAutoSendSeconds,
  WEEKLY_REVIEW_WELCOME_SEEN_SETTING_TYPE,
  WORKOUT_AUTONOMY_SETTING_TYPE,
  WORKOUT_HISTORY_DAYS_SETTING_TYPE,
  WORKOUT_INSIGHTS_SETTING_TYPE,
  WORKOUT_VIEW_SETTING_TYPE,
  type WorkoutAutonomy,
  type WorkoutHistoryDays,
  WRITE_HEALTH_BODY_METRICS_SETTING_TYPE,
  WRITE_HEALTH_DATA_SETTING_TYPE,
  WRITE_HEALTH_NUTRITION_SETTING_TYPE,
  WRITE_HEALTH_WORKOUTS_SETTING_TYPE,
  YEAR_REVIEW_DISMISSED_YEAR_SETTING_TYPE,
} from '@/constants/settings';
import { parseTrackingFocus, type TrackingFocus } from '@/constants/trackingFocus';
import { type AiConsentRecords, parseAiConsentRecords } from '@/utils/aiConsent';
import { type AiImageTier, parseAiImageTier } from '@/utils/aiImagePlan';
import { parseAiProviderOrder, serializeAiProviderOrder } from '@/utils/aiProviderOrder';
import { parseThinkingLevel, type ThinkingLevel } from '@/utils/aiThinkingLevel';
import {
  type ComebackState,
  parseComebackState,
  serializeComebackState,
} from '@/utils/comeback/comebackState';
import { parseDayStartMinutes } from '@/utils/dayStart';
import {
  emptyFreshStartState,
  parseFreshStartState,
  serializeFreshStartState,
} from '@/utils/freshStart/state';
import type { FreshStartState } from '@/utils/freshStart/types';
import { type OnDeviceEngineChoice, parseOnDeviceEngineChoice } from '@/utils/onDeviceEngine';
import { clampRestSeconds } from '@/utils/restTimer';
import {
  parseDismissedSetupNudges,
  serializeDismissedSetupNudges,
  type SetupNudgeTrigger,
} from '@/utils/setupNudge';
import { normalizeThemeOption } from '@/utils/themeSelection';
import { FOCUS_PRESETS } from '@/utils/trackingFocusPreset';
import { parseExcludedGroups, serializeExcludedGroups } from '@/utils/trainingBalance/muscleGroups';
import type { TrainingBalanceGroup } from '@/utils/trainingBalance/types';
import { getDefaultUnits } from '@/utils/units';

const DEFAULT_MAX_AI_MEMORIES = 50;

function parseUnits(raw: string): Units {
  if (raw === '1') {
    return 'imperial';
  }

  return raw === '0' ? 'metric' : getDefaultUnits();
}

export type SettingDefinition<T> = {
  type: string;
  defaultValue: T;
  parse: (raw: string) => T;
  serialize: (value: T) => string;
  encrypted?: true;
};

export type PlainSettingDefinition<T> = SettingDefinition<T> & { encrypted?: never };

export type EncryptedSettingDefinition = SettingDefinition<string> & { encrypted: true };

export type SettingWriteEntry = {
  type: string;
  value: string;
  encrypted?: true;
};

export function settingEntry<T>(setting: SettingDefinition<T>, value: T): SettingWriteEntry {
  return {
    type: setting.type,
    value: setting.serialize(value),
    ...(setting.encrypted ? { encrypted: true } : {}),
  };
}

const booleanSetting = (type: string, defaultValue: boolean): PlainSettingDefinition<boolean> => ({
  type,
  defaultValue,
  parse: (raw) => raw === 'true',
  serialize: (value) => String(value),
});

const optionalBooleanSetting = (type: string): PlainSettingDefinition<boolean | null> => ({
  type,
  defaultValue: null,
  parse: (raw) => (raw === 'true' ? true : raw === 'false' ? false : null),
  serialize: (value) => (value === null ? '' : String(value)),
});

const textSetting = (type: string, defaultValue = ''): PlainSettingDefinition<string> => ({
  type,
  defaultValue,
  parse: (raw) => raw,
  serialize: (value) => value,
});

const encryptedSetting = (type: string): EncryptedSettingDefinition => ({
  type,
  defaultValue: '',
  parse: (raw) => raw,
  serialize: (value) => value,
  encrypted: true,
});

const choiceSetting = <T extends string>(
  type: string,
  parse: (raw: string) => T
): PlainSettingDefinition<T> => ({
  type,
  defaultValue: parse(''),
  parse,
  serialize: (value) => value,
});

const navSlotSetting = (type: string, fallback: NavItemKey) =>
  choiceSetting<NavItemKey>(type, (raw) => NAV_ITEM_KEYS.find((key) => key === raw) ?? fallback);

const DEFAULT_REVIEW_WEEKDAY = 1;
const isWeekday = (value: number) => Number.isInteger(value) && value >= 0 && value <= 6;

export type WorkoutView = 'inline' | 'guided';

export const SETTINGS = {
  connectHealthData: booleanSetting(CONNECT_HEALTH_DATA_SETTING_TYPE, false),
  readHealthData: booleanSetting(READ_HEALTH_DATA_SETTING_TYPE, false),
  writeHealthData: booleanSetting(WRITE_HEALTH_DATA_SETTING_TYPE, false),
  readHealthBodyMetrics: booleanSetting(READ_HEALTH_BODY_METRICS_SETTING_TYPE, true),
  writeHealthBodyMetrics: booleanSetting(WRITE_HEALTH_BODY_METRICS_SETTING_TYPE, true),
  readHealthNutrition: booleanSetting(READ_HEALTH_NUTRITION_SETTING_TYPE, true),
  writeHealthNutrition: booleanSetting(WRITE_HEALTH_NUTRITION_SETTING_TYPE, true),
  writeHealthWorkouts: booleanSetting(WRITE_HEALTH_WORKOUTS_SETTING_TYPE, true),
  notificationsWorkoutReminders: booleanSetting(
    NOTIFICATIONS_WORKOUT_REMINDERS_SETTING_TYPE,
    false
  ),
  notificationsActiveWorkout: booleanSetting(NOTIFICATIONS_ACTIVE_WORKOUT_SETTING_TYPE, false),
  notificationsNutritionOverview: booleanSetting(
    NOTIFICATIONS_NUTRITION_OVERVIEW_SETTING_TYPE,
    false
  ),
  notificationsMenstrualCycle: booleanSetting(NOTIFICATIONS_MENSTRUAL_CYCLE_SETTING_TYPE, false),
  notificationsRestTimer: booleanSetting(NOTIFICATIONS_REST_TIMER_SETTING_TYPE, false),
  notificationsWorkoutDuration: booleanSetting(NOTIFICATIONS_WORKOUT_DURATION_SETTING_TYPE, false),
  useOcrBeforeAi: booleanSetting(USE_OCR_BEFORE_AI_SETTING_TYPE, false),
  useMusclogFreeTier: booleanSetting(USE_MUSCLOG_FREE_TIER_SETTING_TYPE, false),
  sendFoundationFoodsToLlm: booleanSetting(SEND_FOUNDATION_FOODS_TO_LLM_SETTING_TYPE, true),
  showDailyMoodPrompt: booleanSetting(SHOW_DAILY_MOOD_PROMPT_SETTING_TYPE, true),
  showDailyWaterPrompt: booleanSetting(SHOW_DAILY_WATER_PROMPT_SETTING_TYPE, true),
  showDailySupplementPrompt: booleanSetting(SHOW_DAILY_SUPPLEMENT_PROMPT_SETTING_TYPE, true),
  alwaysAllowFoodEditing: booleanSetting(ALWAYS_ALLOW_FOOD_EDITING_SETTING_TYPE, false),
  showFoodWeightUnits: booleanSetting(SHOW_FOOD_WEIGHT_UNITS_SETTING_TYPE, false),
  showWeightPrediction: booleanSetting(SHOW_WEIGHT_PREDICTION_SETTING_TYPE, true),
  showDietBalance: booleanSetting(SHOW_DIET_BALANCE_SETTING_TYPE, true),
  showTrainingBalance: booleanSetting(SHOW_TRAINING_BALANCE_SETTING_TYPE, true),
  requireExportEncryption: booleanSetting(REQUIRE_EXPORT_ENCRYPTION_SETTING_TYPE, true),
  disableMinimumCalories: booleanSetting(DISABLE_MINIMUM_CALORIES_SETTING_TYPE, false),
  useBfForCalculations: booleanSetting(USE_BF_FOR_CALCULATIONS_SETTING_TYPE, false),
  intuitiveEatingMode: booleanSetting(INTUITIVE_EATING_MODE_SETTING_TYPE, false),
  enableFastedDay: booleanSetting(ENABLE_FASTED_DAY_SETTING_TYPE, false),
  includeFiberInCarbs: booleanSetting(INCLUDE_FIBER_IN_CARBS_SETTING_TYPE, true),
  advancedDataManagement: booleanSetting(ADVANCED_DATA_MANAGEMENT_SETTING_TYPE, false),
  bleGenerateChartPayload: booleanSetting(BLE_GENERATE_CHART_PAYLOAD_SETTING_TYPE, false),
  sensorAutoConnect: booleanSetting(SENSOR_AUTO_CONNECT_SETTING_TYPE, true),
  googleGeminiApiKey: encryptedSetting(GOOGLE_GEMINI_API_KEY_SETTING_TYPE),
  openAiApiKey: encryptedSetting(OPENAI_API_KEY_SETTING_TYPE),
  claudeApiKey: encryptedSetting(CLAUDE_API_KEY_SETTING_TYPE),
  localLlmApiKey: encryptedSetting(LOCAL_LLM_API_KEY_SETTING_TYPE),
  localLlmHeaders: encryptedSetting(LOCAL_LLM_HEADERS_SETTING_TYPE),
  googleGeminiModel: textSetting(GOOGLE_GEMINI_MODEL_SETTING_TYPE),
  openAiModel: textSetting(OPENAI_MODEL_SETTING_TYPE),
  claudeModel: textSetting(CLAUDE_MODEL_SETTING_TYPE),
  localLlmModel: textSetting(LOCAL_LLM_MODEL_SETTING_TYPE, 'llama3'),
  localLlmBaseUrl: textSetting(LOCAL_LLM_BASE_URL_SETTING_TYPE, 'http://localhost:11434/v1'),
  autoUpdateAiModels: booleanSetting(AUTO_UPDATE_AI_MODELS_SETTING_TYPE, true),
  enableGoogleGemini: booleanSetting(ENABLE_GOOGLE_GEMINI_SETTING_TYPE, true),
  enableOpenAi: booleanSetting(ENABLE_OPENAI_SETTING_TYPE, true),
  enableClaude: booleanSetting(ENABLE_CLAUDE_SETTING_TYPE, true),
  enableLocalLlm: booleanSetting(ENABLE_LOCAL_LLM_SETTING_TYPE, false),
  useHostedAi: booleanSetting(USE_HOSTED_AI_SETTING_TYPE, false),
  aiProviderOrder: {
    type: AI_PROVIDER_ORDER_SETTING_TYPE,
    defaultValue: serializeAiProviderOrder(AI_PROVIDER_KINDS),
    parse: (raw) => serializeAiProviderOrder(parseAiProviderOrder(raw)),
    serialize: (value) => serializeAiProviderOrder(parseAiProviderOrder(value)),
  } satisfies SettingDefinition<string>,
  aiFallback: booleanSetting(AI_FALLBACK_SETTING_TYPE, false),
  thinkingLevel: choiceSetting<ThinkingLevel>(USE_THINKING_MODE_SETTING_TYPE, parseThinkingLevel),
  aiImageQuality: choiceSetting<AiImageTier>(AI_IMAGE_QUALITY_SETTING_TYPE, parseAiImageTier),
  promptLanguage: choiceSetting<PromptLanguage>(
    AI_PROMPT_LANGUAGE_SETTING_TYPE,
    parsePromptLanguage
  ),
  onDeviceEngine: choiceSetting<OnDeviceEngineChoice>(
    ON_DEVICE_ENGINE_SETTING_TYPE,
    parseOnDeviceEngineChoice
  ),
  aiConsentRecords: {
    type: AI_CONSENT_RECORDS_SETTING_TYPE,
    defaultValue: {},
    parse: parseAiConsentRecords,
    serialize: (records) => JSON.stringify(records),
  } satisfies SettingDefinition<AiConsentRecords>,
  premiumConsentVersion: {
    type: PREMIUM_CONSENT_VERSION_SETTING_TYPE,
    defaultValue: null,
    parse: (raw) => {
      const value = Number(raw);

      return Number.isInteger(value) && value > 0 ? value : null;
    },
    serialize: (value) => (value === null ? '' : String(value)),
  } satisfies SettingDefinition<number | null>,
  cycleShowPredictions: booleanSetting(CYCLE_SHOW_PREDICTIONS_SETTING_TYPE, true),
  cycleShowFertility: booleanSetting(CYCLE_SHOW_FERTILITY_SETTING_TYPE, false),
  cycleNotificationStyle: choiceSetting<CycleNotificationStyle>(
    CYCLE_NOTIFICATION_STYLE_SETTING_TYPE,
    parseCycleNotificationStyle
  ),
  cycleQuickLog: textSetting(CYCLE_QUICK_LOG_SETTING_TYPE),
  cyclePinSuggested: textSetting(CYCLE_PIN_SUGGESTED_SETTING_TYPE),
  cycleVariabilityHintDismissed: booleanSetting(CYCLE_VARIABILITY_HINT_SETTING_TYPE, false),
  appLockScopes: {
    type: APP_LOCK_SCOPES_SETTING_TYPE,
    defaultValue: [],
    parse: parseAppLockScopes,
    serialize: serializeAppLockScopes,
  } satisfies SettingDefinition<AppLockScope[]>,
  trainingBalanceExcludedGroups: {
    type: TRAINING_BALANCE_EXCLUDED_GROUPS_SETTING_TYPE,
    defaultValue: [],
    parse: parseExcludedGroups,
    serialize: serializeExcludedGroups,
  } satisfies SettingDefinition<TrainingBalanceGroup[]>,
  workoutAutonomy: choiceSetting<WorkoutAutonomy>(
    WORKOUT_AUTONOMY_SETTING_TYPE,
    parseWorkoutAutonomy
  ),
  autoStartRestTimer: booleanSetting(AUTO_START_REST_TIMER_SETTING_TYPE, true),
  restGame: booleanSetting(REST_GAME_SETTING_TYPE, false),
  restTimerHaptics: booleanSetting(REST_TIMER_HAPTICS_SETTING_TYPE, true),
  restAlertSound: choiceSetting<RestAlertSound>(REST_ALERT_SOUND_SETTING_TYPE, parseRestAlertSound),
  restHapticStrength: choiceSetting<RestHapticStrength>(
    REST_HAPTIC_STRENGTH_SETTING_TYPE,
    parseRestHapticStrength
  ),
  restHeadsUpSeconds: {
    type: REST_HEADS_UP_SECONDS_SETTING_TYPE,
    defaultValue: parseRestHeadsUpSeconds(''),
    parse: parseRestHeadsUpSeconds,
    serialize: (seconds) => String(seconds),
  } satisfies SettingDefinition<RestHeadsUpSeconds>,
  defaultRestSeconds: {
    type: DEFAULT_REST_SECONDS_SETTING_TYPE,
    defaultValue: DEFAULT_REST_SECONDS,
    parse: (raw) => (raw.trim() === '' ? DEFAULT_REST_SECONDS : clampRestSeconds(Number(raw))),
    serialize: (seconds) => String(clampRestSeconds(seconds)),
  } satisfies SettingDefinition<number>,
  activeGymId: {
    type: ACTIVE_GYM_ID_SETTING_TYPE,
    defaultValue: null,
    parse: (raw) => raw || null,
    serialize: (id) => id ?? '',
  } satisfies SettingDefinition<string | null>,
  showHomeSteps: booleanSetting(SHOW_HOME_STEPS_SETTING_TYPE, true),
  coachPersona: choiceSetting<CoachPersonaId>(COACH_PERSONA_SETTING_TYPE, parseCoachPersonaId),
  coachCustomPersona: {
    type: COACH_CUSTOM_PERSONA_SETTING_TYPE,
    defaultValue: parseCustomPersona(null),
    parse: parseCustomPersona,
    serialize: serializeCustomPersona,
  } satisfies SettingDefinition<CustomCoachPersona>,
  homeHeatmaps: choiceSetting<HomeHeatmaps>(HOME_HEATMAPS_SETTING_TYPE, parseHomeHeatmaps),
  homeHeatmapLayout: choiceSetting<HomeHeatmapLayout>(
    HOME_HEATMAP_LAYOUT_SETTING_TYPE,
    parseHomeHeatmapLayout
  ),
  homeBalanceScores: choiceSetting<HomeBalanceScores>(
    HOME_BALANCE_SCORES_SETTING_TYPE,
    parseHomeBalanceScores
  ),
  energyUnit: choiceSetting<EnergyUnit>(ENERGY_UNIT_SETTING_TYPE, parseEnergyUnit),
  labelEnergyUnit: choiceSetting<LabelEnergyUnitChoice>(
    LABEL_ENERGY_UNIT_SETTING_TYPE,
    parseLabelEnergyUnitChoice
  ),
  foodDiaryCompact: booleanSetting(FOOD_DIARY_COMPACT_SETTING_TYPE, false),
  allInOneCamera: booleanSetting(ALL_IN_ONE_CAMERA_SETTING_TYPE, false),
  animatedLoggy: booleanSetting(ANIMATED_LOGGY_SETTING_TYPE, true),
  showLoggy: booleanSetting(SHOW_LOGGY_SETTING_TYPE, true),
  hapticFeedback: booleanSetting(HAPTIC_FEEDBACK_SETTING_TYPE, true),
  themePlated: optionalBooleanSetting(THEME_PLATED_SETTING_TYPE),
  themeBackground: optionalBooleanSetting(THEME_BACKGROUND_SETTING_TYPE),
  aiMealCameraFlow: choiceSetting<AiMealCameraFlow>(
    AI_MEAL_CAMERA_FLOW_SETTING_TYPE,
    parseAiMealCameraFlow
  ),
  foodDiaryGrouping: choiceSetting<FoodDiaryGrouping>(
    FOOD_DIARY_GROUPING_SETTING_TYPE,
    parseFoodDiaryGrouping
  ),
  foodQuickActions: {
    type: FOOD_QUICK_ACTIONS_SETTING_TYPE,
    defaultValue: serializeFoodQuickActions(DEFAULT_FOOD_QUICK_ACTIONS),
    parse: (raw) => serializeFoodQuickActions(parseFoodQuickActions(raw)),
    serialize: (value) => serializeFoodQuickActions(parseFoodQuickActions(value)),
  } satisfies SettingDefinition<string>,
  voiceCommandTools: textSetting(VOICE_COMMAND_TOOLS_SETTING_TYPE),
  voiceAutoSendSeconds: {
    type: VOICE_AUTO_SEND_SECONDS_SETTING_TYPE,
    defaultValue: parseVoiceAutoSendSeconds(''),
    parse: parseVoiceAutoSendSeconds,
    serialize: (seconds) => String(seconds),
  } satisfies SettingDefinition<VoiceAutoSendSeconds>,
  navCenterAction: choiceSetting<NavCenterAction>(
    NAV_CENTER_ACTION_SETTING_TYPE,
    parseNavCenterAction
  ),
  speechEngine: choiceSetting<SpeechEngineChoice>(
    SPEECH_ENGINE_SETTING_TYPE,
    parseSpeechEngineChoice
  ),
  speechLocalModel: choiceSetting<SpeechLocalModelChoice>(
    SPEECH_LOCAL_MODEL_SETTING_TYPE,
    parseSpeechLocalModelChoice
  ),
  workoutView: choiceSetting<WorkoutView>(WORKOUT_VIEW_SETTING_TYPE, (raw) =>
    raw === 'inline' ? 'inline' : 'guided'
  ),
  reviewWeekday: {
    type: REVIEW_WEEKDAY_SETTING_TYPE,
    defaultValue: DEFAULT_REVIEW_WEEKDAY,
    parse: (raw) => {
      if (raw.trim() === '') {
        return DEFAULT_REVIEW_WEEKDAY;
      }

      const value = Number(raw);
      return isWeekday(value) ? value : DEFAULT_REVIEW_WEEKDAY;
    },
    serialize: (value) => {
      if (!isWeekday(value)) {
        throw new Error('Invalid weekday');
      }

      return String(value);
    },
  } satisfies SettingDefinition<number>,
  notificationsWeeklyReview: booleanSetting(NOTIFICATIONS_WEEKLY_REVIEW_SETTING_TYPE, false),
  weeklyReviewWelcomeSeen: booleanSetting(WEEKLY_REVIEW_WELCOME_SEEN_SETTING_TYPE, false),
  comebackState: {
    type: COMEBACK_STATE_SETTING_TYPE,
    defaultValue: parseComebackState(null),
    parse: parseComebackState,
    serialize: serializeComebackState,
  } satisfies SettingDefinition<ComebackState>,
  freshStartState: {
    type: FRESH_START_STATE_SETTING_TYPE,
    defaultValue: emptyFreshStartState(),
    parse: parseFreshStartState,
    serialize: serializeFreshStartState,
  } satisfies SettingDefinition<FreshStartState>,
  yearReviewDismissedYear: {
    type: YEAR_REVIEW_DISMISSED_YEAR_SETTING_TYPE,
    defaultValue: null,
    parse: (raw: string) => {
      const year = Number(raw);
      return raw !== '' && Number.isInteger(year) ? year : null;
    },
    serialize: (value: number | null) => (value === null ? '' : String(value)),
  } satisfies SettingDefinition<number | null>,
  dayStartMinutes: {
    type: DAY_START_MINUTES_SETTING_TYPE,
    defaultValue: 0,
    parse: parseDayStartMinutes,
    serialize: (value: number) => String(parseDayStartMinutes(value)),
  } satisfies SettingDefinition<number>,
  trackingFocus: choiceSetting<TrackingFocus>(TRACKING_FOCUS_SETTING_TYPE, parseTrackingFocus),
  setupNudgesDismissed: {
    type: SETUP_NUDGES_DISMISSED_SETTING_TYPE,
    defaultValue: [],
    parse: parseDismissedSetupNudges,
    serialize: serializeDismissedSetupNudges,
  } satisfies SettingDefinition<SetupNudgeTrigger[]>,
  guestUsername: textSetting(GUEST_USERNAME_SETTING_TYPE),
  units: {
    type: UNITS_SETTING_TYPE,
    get defaultValue() {
      return getDefaultUnits();
    },
    parse: parseUnits,
    serialize: (value: Units) => (value === 'imperial' ? '1' : '0'),
  } satisfies SettingDefinition<Units>,
  language: textSetting(LANGUAGE_SETTING_TYPE, 'en-US'),
  theme: choiceSetting<ThemeOption>(THEME_SETTING_TYPE, normalizeThemeOption),
  useOnDeviceAi: booleanSetting(USE_ON_DEVICE_AI_SETTING_TYPE, false),
  navSlot1: navSlotSetting(NAV_SLOT_1_SETTING_TYPE, FOCUS_PRESETS.both.navSlot1),
  navSlot2: navSlotSetting(NAV_SLOT_2_SETTING_TYPE, FOCUS_PRESETS.both.navSlot2),
  navSlot3: navSlotSetting(NAV_SLOT_3_SETTING_TYPE, FOCUS_PRESETS.both.navSlot3),
  conversationContext: choiceSetting<ConversationContext>(
    CONVERSATION_CONTEXT,
    (raw) => CONVERSATION_CONTEXTS.find((context) => context === raw) ?? 'general'
  ),
  anonymousBugReport: booleanSetting(ANONYMOUS_BUG_REPORT_SETTING_TYPE, true),
  notifications: booleanSetting(NOTIFICATIONS_SETTING_TYPE, false),
  dailyNutritionInsights: booleanSetting(DAILY_NUTRITION_INSIGHTS_SETTING_TYPE, false),
  workoutInsights: booleanSetting(WORKOUT_INSIGHTS_SETTING_TYPE, false),
  maxAiMemories: {
    type: MAX_AI_MEMORIES_SETTING_TYPE,
    defaultValue: DEFAULT_MAX_AI_MEMORIES,
    parse: (raw) => parseInt(raw, 10) || DEFAULT_MAX_AI_MEMORIES,
    serialize: (value) => String(value),
  } satisfies SettingDefinition<number>,
  nutritionLogHistoryDays: choiceSetting<NutritionLogHistoryDays>(
    NUTRITION_LOG_HISTORY_DAYS_SETTING_TYPE,
    parseHistoryDays
  ),
  workoutHistoryDays: choiceSetting<WorkoutHistoryDays>(
    WORKOUT_HISTORY_DAYS_SETTING_TYPE,
    parseHistoryDays
  ),
  nutritionDisplay: textSetting(NUTRITION_DISPLAY_SETTING_TYPE, '11111'),
  foodSearchSource: {
    type: FOOD_SEARCH_SOURCE_SETTING_TYPE,
    defaultValue: DEFAULT_FOOD_SEARCH_SOURCE,
    parse: normalizeFoodSearchSource,
    serialize: normalizeFoodSearchSource,
  } satisfies SettingDefinition<FoodSearchSource>,
  chartTooltipPosition: choiceSetting<ChartTooltipPosition>(
    CHART_TOOLTIP_POSITION_SETTING_TYPE,
    parseChartTooltipPosition
  ),
  progressionMode: choiceSetting<ProgressionMode>(
    PROGRESSION_MODE_SETTING_TYPE,
    parseProgressionMode
  ),
  homeSummaryCard: choiceSetting<HomeSummaryCard>(
    HOME_SUMMARY_CARD_SETTING_TYPE,
    parseHomeSummaryCard
  ),
  homeActions: {
    type: HOME_ACTIONS_SETTING_TYPE,
    defaultValue: DEFAULT_HOME_ACTIONS,
    parse: parseHomeActions,
    serialize: (keys) => JSON.stringify(keys.slice(0, MAX_HOME_ACTIONS)),
  } satisfies SettingDefinition<readonly HomeActionKey[]>,
} as const;

export type SettingName = keyof typeof SETTINGS;

export type SettingValue<N extends SettingName> = ReturnType<(typeof SETTINGS)[N]['parse']>;

export type EncryptedSettingName = {
  [K in SettingName]: (typeof SETTINGS)[K] extends { encrypted: true } ? K : never;
}[SettingName];

export const ENCRYPTED_SETTING_NAMES = (Object.keys(SETTINGS) as SettingName[]).filter(
  (name): name is EncryptedSettingName =>
    'encrypted' in SETTINGS[name] && SETTINGS[name].encrypted === true
);

export const ENCRYPTED_SETTING_TYPES: readonly string[] = ENCRYPTED_SETTING_NAMES.map(
  (name) => SETTINGS[name].type
);

export function defaultSettings<N extends SettingName>(
  names: readonly N[]
): { [K in N]: SettingValue<K> } {
  return Object.fromEntries(names.map((name) => [name, SETTINGS[name].defaultValue])) as {
    [K in N]: SettingValue<K>;
  };
}

export function readSettings<N extends Exclude<SettingName, EncryptedSettingName>>(
  map: ReadonlyMap<string, string>,
  names: readonly N[]
): { [K in N]: SettingValue<K> } {
  return Object.fromEntries(
    names.map((name) => [name, readSetting<unknown>(map, SETTINGS[name])])
  ) as {
    [K in N]: SettingValue<K>;
  };
}

export function readSetting<T>(
  map: ReadonlyMap<string, string>,
  setting: Pick<PlainSettingDefinition<T>, 'type' | 'defaultValue' | 'parse' | 'encrypted'>
): T {
  const raw = map.get(setting.type);
  return raw === undefined ? setting.defaultValue : setting.parse(raw);
}

export function readFoodWeightUnits(map: ReadonlyMap<string, string>, units: Units): boolean {
  const raw = map.get(SETTINGS.showFoodWeightUnits.type);

  return raw === undefined ? units === 'imperial' : SETTINGS.showFoodWeightUnits.parse(raw);
}
