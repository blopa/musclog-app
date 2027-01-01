import { THEME_DEFINITIONS, THEME_IDS as REGISTRY_THEME_IDS } from '@/theme.registry';
import { prefersCnfFirst } from '@/utils/cnf/cnfRegion';

export const UNITS_SETTING_TYPE = 'unit_system';

export const ENERGY_UNIT_SETTING_TYPE = 'energy_unit';
export const LABEL_ENERGY_UNIT_SETTING_TYPE = 'label_energy_unit';

export const THEME_SETTING_TYPE = 'theme';
export const THEME_PLATED_SETTING_TYPE = 'theme_plated';
export const THEME_BACKGROUND_SETTING_TYPE = 'theme_background';

export const CONNECT_HEALTH_DATA_SETTING_TYPE = 'connect_health_data';

export const READ_HEALTH_DATA_SETTING_TYPE = 'read_health_data';

export const WRITE_HEALTH_DATA_SETTING_TYPE = 'write_health_data';

/**
 * Per-category switches under the master Read/Write health data toggles. They default to on, so a
 * missing row means "allowed"; only an explicit `false` stops that category.
 */
export const READ_HEALTH_BODY_METRICS_SETTING_TYPE = 'read_health_body_metrics';
export const WRITE_HEALTH_BODY_METRICS_SETTING_TYPE = 'write_health_body_metrics';
export const READ_HEALTH_NUTRITION_SETTING_TYPE = 'read_health_nutrition';
export const WRITE_HEALTH_NUTRITION_SETTING_TYPE = 'write_health_nutrition';
export const WRITE_HEALTH_WORKOUTS_SETTING_TYPE = 'write_health_workouts';

export type HealthSyncScope =
  | 'readHealthBodyMetrics'
  | 'writeHealthBodyMetrics'
  | 'readHealthNutrition'
  | 'writeHealthNutrition'
  | 'writeHealthWorkouts';

export const HEALTH_SYNC_SCOPE_SETTING_TYPES: Record<HealthSyncScope, string> = {
  readHealthBodyMetrics: READ_HEALTH_BODY_METRICS_SETTING_TYPE,
  writeHealthBodyMetrics: WRITE_HEALTH_BODY_METRICS_SETTING_TYPE,
  readHealthNutrition: READ_HEALTH_NUTRITION_SETTING_TYPE,
  writeHealthNutrition: WRITE_HEALTH_NUTRITION_SETTING_TYPE,
  writeHealthWorkouts: WRITE_HEALTH_WORKOUTS_SETTING_TYPE,
};

export const ANONYMOUS_BUG_REPORT_SETTING_TYPE = 'anonymous_bug_report';

export const GOOGLE_GEMINI_API_KEY_SETTING_TYPE = 'google_gemini_api_key';

export const GOOGLE_GEMINI_MODEL_SETTING_TYPE = 'google_gemini_model';

export const OPENAI_API_KEY_SETTING_TYPE = 'openai_api_key';

export const OPENAI_MODEL_SETTING_TYPE = 'openai_model';

export const CLAUDE_API_KEY_SETTING_TYPE = 'claude_api_key';

export const CLAUDE_MODEL_SETTING_TYPE = 'claude_model';
export const AUTO_UPDATE_AI_MODELS_SETTING_TYPE = 'auto_update_ai_models';

export const ENABLE_CLAUDE_SETTING_TYPE = 'enable_claude';

export const ENABLE_GOOGLE_GEMINI_SETTING_TYPE = 'enable_google_gemini';

export const ENABLE_OPENAI_SETTING_TYPE = 'enable_openai';

export const ENABLE_LOCAL_LLM_SETTING_TYPE = 'enable_local_llm';

export const LOCAL_LLM_BASE_URL_SETTING_TYPE = 'local_llm_base_url';

export const LOCAL_LLM_MODEL_SETTING_TYPE = 'local_llm_model';

export const LOCAL_LLM_API_KEY_SETTING_TYPE = 'local_llm_api_key';

export const LOCAL_LLM_HEADERS_SETTING_TYPE = 'local_llm_headers';

export const DAILY_NUTRITION_INSIGHTS_SETTING_TYPE = 'daily_nutrition_insights';

export const WORKOUT_INSIGHTS_SETTING_TYPE = 'workout_insights';

export const NOTIFICATIONS_SETTING_TYPE = 'notifications';

export const NOTIFICATIONS_WORKOUT_REMINDERS_SETTING_TYPE = 'notifications_workout_reminders';

export const NOTIFICATIONS_ACTIVE_WORKOUT_SETTING_TYPE = 'notifications_active_workout';

export const NOTIFICATIONS_NUTRITION_OVERVIEW_SETTING_TYPE = 'notifications_nutrition_overview';

export const NOTIFICATIONS_MENSTRUAL_CYCLE_SETTING_TYPE = 'notifications_menstrual_cycle';

export const NOTIFICATIONS_REST_TIMER_SETTING_TYPE = 'notifications_rest_timer';

export const NOTIFICATIONS_WORKOUT_DURATION_SETTING_TYPE = 'notifications_workout_duration';

export const NOTIFICATION_PREFERENCES_SETTING_TYPE = 'notification_preferences';

export const CONVERSATION_CONTEXT = 'conversation_context';

export const LANGUAGE_SETTING_TYPE = 'language';

export const USE_OCR_BEFORE_AI_SETTING_TYPE = 'use_ocr_before_ai';

export const SEND_FOUNDATION_FOODS_TO_LLM_SETTING_TYPE = 'send_foundation_foods_to_llm';

export const NAV_SLOT_1_SETTING_TYPE = 'nav_slot_1';
export const NAV_SLOT_2_SETTING_TYPE = 'nav_slot_2';
export const NAV_SLOT_3_SETTING_TYPE = 'nav_slot_3';

export const FOOD_SEARCH_SOURCE_SETTING_TYPE = 'food_search_source';

export const INCLUDE_FIBER_IN_CARBS_SETTING_TYPE = 'include_fiber_in_carbs';

export const CHART_TOOLTIP_POSITION_SETTING_TYPE = 'chart_tooltip_position';

export const MAX_AI_MEMORIES_SETTING_TYPE = 'max_ai_memories';

export const USE_THINKING_MODE_SETTING_TYPE = 'use_thinking_mode';

export const BLE_GENERATE_CHART_PAYLOAD_SETTING_TYPE = 'ble_generate_chart_payload';

export const SENSOR_AUTO_CONNECT_SETTING_TYPE = 'sensor_auto_connect';

export const SHOW_DAILY_MOOD_PROMPT_SETTING_TYPE = 'show_daily_mood_prompt';

export const SHOW_DAILY_WATER_PROMPT_SETTING_TYPE = 'show_daily_water_prompt';

export const SHOW_DAILY_SUPPLEMENT_PROMPT_SETTING_TYPE = 'show_daily_supplement_prompt';

export const SHOW_HOME_STEPS_SETTING_TYPE = 'show_home_steps';

export const LAST_HOME_WATER_PROMPT_ANSWERED_DAY_SETTING_TYPE =
  'last_home_water_prompt_answered_day';

export const ALWAYS_ALLOW_FOOD_EDITING_SETTING_TYPE = 'always_allow_food_editing';
export const SHOW_FOOD_WEIGHT_UNITS_SETTING_TYPE = 'show_food_weight_units';

export const SHOW_WEIGHT_PREDICTION_SETTING_TYPE = 'show_weight_prediction';
export const SHOW_DIET_BALANCE_SETTING_TYPE = 'show_diet_balance';
export const SHOW_TRAINING_BALANCE_SETTING_TYPE = 'show_training_balance';
export const TRAINING_BALANCE_EXCLUDED_GROUPS_SETTING_TYPE = 'training_balance_excluded_groups';

export const REQUIRE_EXPORT_ENCRYPTION_SETTING_TYPE = 'require_export_encryption';

export const DISABLE_MINIMUM_CALORIES_SETTING_TYPE = 'disable_minimum_calories';

export const USE_BF_FOR_CALCULATIONS_SETTING_TYPE = 'use_bf_for_calculations';

export const INTUITIVE_EATING_MODE_SETTING_TYPE = 'intuitive_eating_mode';

export const ENABLE_FASTED_DAY_SETTING_TYPE = 'enable_fasted_day';

export const CYCLE_SHOW_PREDICTIONS_SETTING_TYPE = 'cycle_show_predictions';
export const CYCLE_SHOW_FERTILITY_SETTING_TYPE = 'cycle_show_fertility';
export const CYCLE_NOTIFICATION_STYLE_SETTING_TYPE = 'cycle_notification_style';
export const CYCLE_QUICK_LOG_SETTING_TYPE = 'cycle_quick_log';
export const CYCLE_PIN_SUGGESTED_SETTING_TYPE = 'cycle_pin_suggested';
export const CYCLE_VARIABILITY_HINT_SETTING_TYPE = 'cycle_variability_hint_dismissed';
export const APP_LOCK_SCOPES_SETTING_TYPE = 'app_lock_mode';

export const PROGRESSION_MODE_SETTING_TYPE = 'progression_mode';

export const ACTIVE_GYM_ID_SETTING_TYPE = 'active_gym_id';
export const WORKOUT_VIEW_SETTING_TYPE = 'workout_view';
export const REVIEW_WEEKDAY_SETTING_TYPE = 'review_weekday';
export const NOTIFICATIONS_WEEKLY_REVIEW_SETTING_TYPE = 'notifications_weekly_review';
export const WEEKLY_REVIEW_WELCOME_SEEN_SETTING_TYPE = 'weekly_review_welcome_seen';

export const COMEBACK_STATE_SETTING_TYPE = 'comeback_state';
export const FRESH_START_STATE_SETTING_TYPE = 'fresh_start_state';

export const WORKOUT_AUTONOMY_SETTING_TYPE = 'workout_autonomy';

export const AUTO_START_REST_TIMER_SETTING_TYPE = 'auto_start_rest_timer';

export const REST_GAME_SETTING_TYPE = 'rest_game';
export const REST_TIMER_HAPTICS_SETTING_TYPE = 'rest_timer_haptics';

export const HAPTIC_FEEDBACK_SETTING_TYPE = 'haptic_feedback';

export const REST_ALERT_SOUND_SETTING_TYPE = 'rest_alert_sound';

export const REST_HAPTIC_STRENGTH_SETTING_TYPE = 'rest_haptic_strength';

export const REST_HEADS_UP_SECONDS_SETTING_TYPE = 'rest_heads_up_seconds';

export const REST_ALERT_SOUNDS = ['on', 'off'] as const;
export type RestAlertSound = (typeof REST_ALERT_SOUNDS)[number];
export const DEFAULT_REST_ALERT_SOUND: RestAlertSound = 'on';

export function parseRestAlertSound(raw: string | null | undefined): RestAlertSound {
  return raw === 'on' || raw === 'off' ? raw : DEFAULT_REST_ALERT_SOUND;
}

export const REST_HAPTIC_STRENGTHS = ['standard', 'strong'] as const;
export type RestHapticStrength = (typeof REST_HAPTIC_STRENGTHS)[number];
export const DEFAULT_REST_HAPTIC_STRENGTH: RestHapticStrength = 'standard';

export function parseRestHapticStrength(raw: string | null | undefined): RestHapticStrength {
  return raw === 'standard' || raw === 'strong' ? raw : DEFAULT_REST_HAPTIC_STRENGTH;
}

export const REST_HEADS_UP_OPTIONS = [0, 10, 20, 30] as const;
export type RestHeadsUpSeconds = (typeof REST_HEADS_UP_OPTIONS)[number];
export const DEFAULT_REST_HEADS_UP_SECONDS: RestHeadsUpSeconds = 10;

export function parseRestHeadsUpSeconds(raw: string | null | undefined): RestHeadsUpSeconds {
  const value = Number(raw);
  return (REST_HEADS_UP_OPTIONS as readonly number[]).includes(value) && raw !== '' && raw != null
    ? (value as RestHeadsUpSeconds)
    : DEFAULT_REST_HEADS_UP_SECONDS;
}

export const DEFAULT_REST_SECONDS_SETTING_TYPE = 'default_rest_seconds';

export const ADVANCED_DATA_MANAGEMENT_SETTING_TYPE = 'advanced_data_management';

export const NUTRITION_DISPLAY_SETTING_TYPE = 'nutrition_display';

export const USE_ON_DEVICE_AI_SETTING_TYPE = 'use_on_device_ai';

export const ON_DEVICE_ENGINE_SETTING_TYPE = 'on_device_engine';

export const USE_HOSTED_AI_SETTING_TYPE = 'use_hosted_ai';

export const AI_IMAGE_QUALITY_SETTING_TYPE = 'ai_image_quality';

export const AI_CONSENT_RECORDS_SETTING_TYPE = 'ai_consent_records';

export const AI_PROVIDER_ORDER_SETTING_TYPE = 'ai_provider_order';

export const AI_FALLBACK_SETTING_TYPE = 'ai_fallback';

export const PREMIUM_CONSENT_VERSION_SETTING_TYPE = 'premium_consent_version';

export const NUTRITION_LOG_HISTORY_DAYS_SETTING_TYPE = 'nutrition_log_history_days';

export const WORKOUT_HISTORY_DAYS_SETTING_TYPE = 'workout_history_days';

export const HOME_SUMMARY_CARD_SETTING_TYPE = 'home_summary_card';

export const HOME_HEATMAPS_SETTING_TYPE = 'home_heatmaps';

export const HOME_BALANCE_SCORES_SETTING_TYPE = 'home_balance_scores';

export const COACH_PERSONA_SETTING_TYPE = 'coach_persona';

export const COACH_CUSTOM_PERSONA_SETTING_TYPE = 'coach_custom_persona';

export const HOME_HEATMAP_LAYOUT_SETTING_TYPE = 'home_heatmap_layout';

export const HEALTH_NUTRITION_TAKEOVERS_SETTING_TYPE = 'health_nutrition_takeovers';

export const ANIMATED_LOGGY_SETTING_TYPE = 'animated_loggy';

export const SHOW_LOGGY_SETTING_TYPE = 'show_loggy';

export const FOOD_DIARY_COMPACT_SETTING_TYPE = 'food_diary_compact';

export const ALL_IN_ONE_CAMERA_SETTING_TYPE = 'all_in_one_camera';

export const FOOD_DIARY_GROUPING_SETTING_TYPE = 'food_diary_grouping';

export const FOOD_QUICK_ACTIONS_SETTING_TYPE = 'food_quick_actions';

export const AI_MEAL_CAMERA_FLOW_SETTING_TYPE = 'ai_meal_camera_flow';
export const AI_PROMPT_LANGUAGE_SETTING_TYPE = 'ai_prompt_language';

export const HOME_ACTIONS_SETTING_TYPE = 'home_actions';

export const USE_MUSCLOG_FREE_TIER_SETTING_TYPE = 'use_musclog_free_tier';
export const DUMP_LLM_REQUESTS_SETTING_TYPE = 'dump_llm_requests';

export const NAV_ITEM_KEYS = [
  'workouts',
  'food',
  'profile',
  'coach',
  'cycle',
  'settings',
  'progress',
  'checkin',
  'notes',
] as const;

export type NavItemKey = (typeof NAV_ITEM_KEYS)[number];

export type NavItemKeyList = readonly NavItemKey[] & { length: (typeof NAV_ITEM_KEYS)['length'] };

export type Units = 'metric' | 'imperial';
export type ThemeId = keyof typeof THEME_DEFINITIONS;
export const THEME_IDS = REGISTRY_THEME_IDS as readonly ThemeId[];
export type ThemeOption = 'system' | ThemeId;
export const PROGRESSION_MODES = ['reps_first', 'weight_first'] as const;
export type ProgressionMode = (typeof PROGRESSION_MODES)[number];

export function parseProgressionMode(raw: string): ProgressionMode {
  return PROGRESSION_MODES.find((option) => option === raw) ?? 'reps_first';
}

export type WorkoutAutonomy = 'manual' | 'suggest';

export const DEFAULT_WORKOUT_AUTONOMY: WorkoutAutonomy = 'suggest';

export function parseWorkoutAutonomy(raw: string | null | undefined): WorkoutAutonomy {
  return raw === 'manual' || raw === 'suggest' ? raw : DEFAULT_WORKOUT_AUTONOMY;
}

const FOOD_SEARCH_PROVIDERS = ['openfood', 'usda', 'musclog', 'cnf'] as const;
export type FoodSearchProvider = (typeof FOOD_SEARCH_PROVIDERS)[number];
export type FoodSearchSource = string;

// Freeze the legacy meanings even when new providers are added.
const LEGACY_FOOD_SEARCH_PROVIDERS = ['openfood', 'usda', 'musclog'];
const DEFAULT_FOOD_SEARCH_PROVIDERS: readonly FoodSearchProvider[] = [
  'openfood',
  'usda',
  'musclog',
];
export const DEFAULT_FOOD_SEARCH_SOURCE = JSON.stringify(DEFAULT_FOOD_SEARCH_PROVIDERS);

export function defaultFoodSearchSourceForRegion(regionCode: string | null | undefined): string {
  return prefersCnfFirst(regionCode)
    ? JSON.stringify([...DEFAULT_FOOD_SEARCH_PROVIDERS, 'cnf'])
    : DEFAULT_FOOD_SEARCH_SOURCE;
}

function decodeFoodSearchSource(raw: string | null | undefined): FoodSearchProvider[] {
  if (raw == null || raw === '') {
    return ['openfood', 'usda', 'musclog'];
  }

  let selected: unknown;
  if (raw === 'both') {
    selected = LEGACY_FOOD_SEARCH_PROVIDERS;
  } else if (raw === 'none') {
    selected = [];
  } else if (raw.startsWith('[')) {
    try {
      selected = JSON.parse(raw);
    } catch {
      return [];
    }
  } else {
    const parts = raw.split('+');
    selected = parts.every((part) => LEGACY_FOOD_SEARCH_PROVIDERS.includes(part)) ? parts : [];
  }

  if (!Array.isArray(selected) || !selected.every((item) => typeof item === 'string')) {
    return [];
  }

  return FOOD_SEARCH_PROVIDERS.filter((provider) => selected.includes(provider));
}

export function normalizeFoodSearchSource(raw: string | null | undefined): string {
  return JSON.stringify(decodeFoodSearchSource(raw));
}

export function isFoodSourceEnabled(
  selection: FoodSearchSource,
  provider: FoodSearchProvider
): boolean {
  return decodeFoodSearchSource(selection).includes(provider);
}

export function setFoodSourceEnabled(
  selection: FoodSearchSource,
  provider: FoodSearchProvider,
  enabled: boolean
): FoodSearchSource {
  const selected = decodeFoodSearchSource(selection);
  return JSON.stringify(
    FOOD_SEARCH_PROVIDERS.filter((item) => (item === provider ? enabled : selected.includes(item)))
  );
}

export type FoodSource = 'user' | 'usda' | 'ai' | 'openfood' | 'foundation' | 'musclog' | 'cnf';
export type ChartTooltipPosition = 'left' | 'right';

export function parseChartTooltipPosition(raw: string): ChartTooltipPosition {
  return raw === 'left' ? 'left' : 'right';
}

export const HISTORY_DAYS_OPTIONS = ['none', '7', '30', '60', '90'] as const;
export type NutritionLogHistoryDays = (typeof HISTORY_DAYS_OPTIONS)[number];
export type WorkoutHistoryDays = (typeof HISTORY_DAYS_OPTIONS)[number];

export function parseHistoryDays(raw: string): NutritionLogHistoryDays {
  return HISTORY_DAYS_OPTIONS.find((option) => option === raw) ?? 'none';
}

export const HOME_SUMMARY_CARD_OPTIONS = ['daily_summary', 'weekly_streak'] as const;
export type HomeSummaryCard = (typeof HOME_SUMMARY_CARD_OPTIONS)[number];

export function parseHomeSummaryCard(raw: string): HomeSummaryCard {
  return HOME_SUMMARY_CARD_OPTIONS.find((option) => option === raw) ?? 'daily_summary';
}

export const ACTIVITY_HEATMAP_SOURCES = ['workouts', 'nutrition'] as const;
export type ActivityHeatmapSource = (typeof ACTIVITY_HEATMAP_SOURCES)[number];

export const HOME_HEATMAPS_OPTIONS = ['none', ...ACTIVITY_HEATMAP_SOURCES, 'both'] as const;
export type HomeHeatmaps = (typeof HOME_HEATMAPS_OPTIONS)[number];

export const HOME_HEATMAP_LAYOUT_OPTIONS = ['full', 'side_by_side', 'compact'] as const;
export type HomeHeatmapLayout = (typeof HOME_HEATMAP_LAYOUT_OPTIONS)[number];

export function parseHomeHeatmaps(raw: string | null | undefined): HomeHeatmaps {
  return HOME_HEATMAPS_OPTIONS.find((option) => option === raw) ?? 'none';
}

export function parseHomeHeatmapLayout(raw: string | null | undefined): HomeHeatmapLayout {
  return HOME_HEATMAP_LAYOUT_OPTIONS.find((option) => option === raw) ?? 'full';
}

export const BALANCE_SCORE_SOURCES = ['training', 'diet'] as const;
export type BalanceScoreSource = (typeof BALANCE_SCORE_SOURCES)[number];

export const HOME_BALANCE_SCORES_OPTIONS = ['none', ...BALANCE_SCORE_SOURCES, 'both'] as const;
export type HomeBalanceScores = (typeof HOME_BALANCE_SCORES_OPTIONS)[number];

export function parseHomeBalanceScores(raw: string | null | undefined): HomeBalanceScores {
  return HOME_BALANCE_SCORES_OPTIONS.find((option) => option === raw) ?? 'none';
}

export const ENERGY_UNIT_OPTIONS = ['kcal', 'kj'] as const;
export type EnergyUnit = (typeof ENERGY_UNIT_OPTIONS)[number];

export const ENERGY_UNIT_LABEL_KEYS: Record<EnergyUnit, string> = {
  kcal: 'common.energyUnit.kcal',
  kj: 'common.energyUnit.kj',
};

export function parseEnergyUnit(raw: string | null | undefined): EnergyUnit {
  return ENERGY_UNIT_OPTIONS.find((option) => option === raw) ?? 'kcal';
}

export type LabelEnergyUnitChoice = EnergyUnit | '';

export function parseLabelEnergyUnitChoice(raw: string | null | undefined): LabelEnergyUnitChoice {
  return ENERGY_UNIT_OPTIONS.find((option) => option === raw) ?? '';
}

export const FOOD_DIARY_GROUPING_OPTIONS = ['categories', 'time'] as const;
export type FoodDiaryGrouping = (typeof FOOD_DIARY_GROUPING_OPTIONS)[number];

export function parseFoodDiaryGrouping(raw: string | null | undefined): FoodDiaryGrouping {
  return FOOD_DIARY_GROUPING_OPTIONS.find((option) => option === raw) ?? 'categories';
}

export const FOOD_QUICK_ACTIONS = [
  'search',
  'scan',
  'ai',
  'external',
  'custom',
  'customMeal',
  'quick',
  'batch',
  'planner',
  'saved',
  'myMeals',
] as const;
export type FoodQuickAction = (typeof FOOD_QUICK_ACTIONS)[number];
export const DEFAULT_FOOD_QUICK_ACTIONS: readonly FoodQuickAction[] = ['scan', 'search', 'myMeals'];

export function parseFoodQuickActions(raw: string | null | undefined): readonly FoodQuickAction[] {
  if (!raw) {
    return DEFAULT_FOOD_QUICK_ACTIONS;
  }

  const choices = raw.split(',');
  if (
    choices.length !== 3 ||
    choices.some((choice) => !FOOD_QUICK_ACTIONS.includes(choice as FoodQuickAction)) ||
    new Set(choices).size !== 3
  ) {
    return DEFAULT_FOOD_QUICK_ACTIONS;
  }

  return choices as FoodQuickAction[];
}

export function serializeFoodQuickActions(actions: readonly FoodQuickAction[]): string {
  return actions.join(',');
}

export function selectFoodQuickAction(
  actions: readonly FoodQuickAction[],
  index: number,
  choice: FoodQuickAction
): readonly FoodQuickAction[] {
  const next = [...actions];
  const existingIndex = next.indexOf(choice);
  if (existingIndex >= 0) {
    next[existingIndex] = next[index];
  }

  next[index] = choice;

  return next;
}

export const VOICE_COMMAND_TOOLS_SETTING_TYPE = 'voice_command_tools';

export const NAV_CENTER_ACTION_SETTING_TYPE = 'nav_center_action';

export const VOICE_AUTO_SEND_SECONDS_SETTING_TYPE = 'voice_auto_send_seconds';

export const VOICE_AUTO_SEND_OPTIONS = [0, 2, 3, 5, 10, 15] as const;
export type VoiceAutoSendSeconds = (typeof VOICE_AUTO_SEND_OPTIONS)[number];
export const DEFAULT_VOICE_AUTO_SEND_SECONDS: VoiceAutoSendSeconds = 2;

export function parseVoiceAutoSendSeconds(raw: string | null | undefined): VoiceAutoSendSeconds {
  return (
    VOICE_AUTO_SEND_OPTIONS.find((option) => String(option) === raw) ??
    DEFAULT_VOICE_AUTO_SEND_SECONDS
  );
}

export const NAV_CENTER_ACTIONS = ['camera', 'voice'] as const;
export type ResolvedNavCenterAction = (typeof NAV_CENTER_ACTIONS)[number];

export const NAV_CENTER_ACTION_CHOICES = ['auto', ...NAV_CENTER_ACTIONS] as const;
export type NavCenterAction = (typeof NAV_CENTER_ACTION_CHOICES)[number];

export function parseNavCenterAction(raw: string | null | undefined): NavCenterAction {
  return NAV_CENTER_ACTION_CHOICES.find((option) => option === raw) ?? 'auto';
}

export const SPEECH_ENGINE_SETTING_TYPE = 'speech_engine';
export const SPEECH_ENGINE_CHOICES = ['auto', 'system', 'local'] as const;
export type SpeechEngineChoice = (typeof SPEECH_ENGINE_CHOICES)[number];

export function parseSpeechEngineChoice(raw: string | null | undefined): SpeechEngineChoice {
  return SPEECH_ENGINE_CHOICES.find((option) => option === raw) ?? 'auto';
}

export const SPEECH_LOCAL_MODEL_SETTING_TYPE = 'speech_local_model';
export const SPEECH_LOCAL_MODEL_CHOICES = ['auto', 'tiny', 'base', 'small'] as const;
export type SpeechLocalModelChoice = (typeof SPEECH_LOCAL_MODEL_CHOICES)[number];

export function parseSpeechLocalModelChoice(
  raw: string | null | undefined
): SpeechLocalModelChoice {
  return SPEECH_LOCAL_MODEL_CHOICES.find((option) => option === raw) ?? 'auto';
}

export const AI_MEAL_CAMERA_FLOWS = ['detailed', 'quick'] as const;
export type AiMealCameraFlow = (typeof AI_MEAL_CAMERA_FLOWS)[number];

export function parseAiMealCameraFlow(raw: string | null | undefined): AiMealCameraFlow {
  return AI_MEAL_CAMERA_FLOWS.find((option) => option === raw) ?? 'detailed';
}

export function homeHeatmapSources(heatmaps: HomeHeatmaps): readonly ActivityHeatmapSource[] {
  if (heatmaps === 'none') {
    return [];
  }

  return heatmaps === 'both' ? ACTIVITY_HEATMAP_SOURCES : [heatmaps];
}

export function effectiveHeatmapLayout(
  layout: HomeHeatmapLayout,
  heatmaps: HomeHeatmaps
): HomeHeatmapLayout {
  return layout === 'side_by_side' && heatmaps !== 'both' ? 'full' : layout;
}

export function availableHeatmapLayouts(heatmaps: HomeHeatmaps): readonly HomeHeatmapLayout[] {
  return HOME_HEATMAP_LAYOUT_OPTIONS.filter(
    (layout) => effectiveHeatmapLayout(layout, heatmaps) === layout
  );
}

export type CycleNotificationStyle = 'discreet' | 'subtle' | 'detailed';
export const CYCLE_NOTIFICATION_STYLES: readonly CycleNotificationStyle[] = [
  'discreet',
  'subtle',
  'detailed',
];

export function parseCycleNotificationStyle(
  raw: string | null | undefined
): CycleNotificationStyle {
  return CYCLE_NOTIFICATION_STYLES.find((style) => style === raw) ?? 'discreet';
}

export const APP_LOCK_SCOPES = ['app', 'cycle', 'workout', 'nutrition', 'progress'] as const;

export type AppLockScope = (typeof APP_LOCK_SCOPES)[number];

export type AppLockArea = Exclude<AppLockScope, 'app'>;

export function parseAppLockScopes(raw: string | undefined | null): AppLockScope[] {
  const stored = new Set((raw ?? '').split(','));

  return APP_LOCK_SCOPES.filter((scope) => stored.has(scope));
}

export function serializeAppLockScopes(scopes: readonly AppLockScope[]): string {
  return parseAppLockScopes(scopes.join(',')).join(',');
}

export const YEAR_REVIEW_DISMISSED_YEAR_SETTING_TYPE = 'year_review_dismissed_year';

export const TRACKING_FOCUS_SETTING_TYPE = 'tracking_focus';
export const DAY_START_MINUTES_SETTING_TYPE = 'day_start_minutes';

export const SETUP_NUDGES_DISMISSED_SETTING_TYPE = 'setup_nudges_dismissed';

export const GUEST_USERNAME_SETTING_TYPE = 'guest_username';
