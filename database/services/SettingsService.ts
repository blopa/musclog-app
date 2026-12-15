import { Q } from '@nozbe/watermelondb';
import type { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

import { type CustomCoachPersona, normalizeCustomPersona } from '@/constants/coachPersonas';
import { type HomeActionKey, MAX_HOME_ACTIONS } from '@/constants/homeActions';
import { type SettingDefinition, SETTINGS } from '@/constants/settingDefinitions';
import {
  ADVANCED_DATA_MANAGEMENT_SETTING_TYPE,
  ALWAYS_ALLOW_FOOD_EDITING_SETTING_TYPE,
  ANONYMOUS_BUG_REPORT_SETTING_TYPE,
  BLE_GENERATE_CHART_PAYLOAD_SETTING_TYPE,
  CHART_TOOLTIP_POSITION_SETTING_TYPE,
  CLAUDE_API_KEY_SETTING_TYPE,
  CONNECT_HEALTH_DATA_SETTING_TYPE,
  CONVERSATION_CONTEXT,
  DAILY_NUTRITION_INSIGHTS_SETTING_TYPE,
  DEFAULT_FOOD_SEARCH_SOURCE,
  DISABLE_MINIMUM_CALORIES_SETTING_TYPE,
  DUMP_LLM_REQUESTS_SETTING_TYPE,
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
  LAST_HOME_WATER_PROMPT_ANSWERED_DAY_SETTING_TYPE,
  LOCAL_LLM_API_KEY_SETTING_TYPE,
  LOCAL_LLM_BASE_URL_SETTING_TYPE,
  LOCAL_LLM_MODEL_SETTING_TYPE,
  MAX_AI_MEMORIES_SETTING_TYPE,
  NAV_SLOT_1_SETTING_TYPE,
  NAV_SLOT_2_SETTING_TYPE,
  NAV_SLOT_3_SETTING_TYPE,
  type NavItemKey,
  normalizeFoodSearchSource,
  NOTIFICATION_PREFERENCES_SETTING_TYPE,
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
import { database } from '@/database/database-instance';
import { encryptOptionalString } from '@/database/encryptionHelpers';
import Setting, { type SettingType } from '@/database/models/Setting';
import { DEFAULT_LANG } from '@/lang/lang';
import type { ThinkingLevel } from '@/utils/aiThinkingLevel';
import {
  type ComebackState,
  parseComebackState,
  serializeComebackState,
} from '@/utils/comeback/comebackState';
import { syncCrashReporting } from '@/utils/crashReporting';
import { decryptDatabaseValue } from '@/utils/encryption';
import {
  type NotificationPreferences,
  parseNotificationPreferences,
} from '@/utils/notificationPolicy';
import { createSerialQueue } from '@/utils/serialQueue';
import { normalizeThemeOption } from '@/utils/themeSelection';
import { FOCUS_PRESETS } from '@/utils/trackingFocusPreset';
import { getDefaultUnits } from '@/utils/units';

type SettingValueUpdate = {
  type: string;
  value: string;
};

type CoachQuickSettingsUpdate = {
  thinkingLevel: ThinkingLevel;
  sendFoundationFoodsToLlm: boolean;
  nutritionLogHistoryDays: NutritionLogHistoryDays;
  workoutHistoryDays: WorkoutHistoryDays;
  useOcrBeforeAi?: boolean;
};

const comebackQueue = createSerialQueue();

const coachPersonaQueue = createSerialQueue();

export class SettingsService {
  static async getUnits(): Promise<'metric' | 'imperial'> {
    const settings = await database
      .get<Setting>('settings')
      .query(Q.where('type', UNITS_SETTING_TYPE), Q.where('deleted_at', Q.eq(null)))
      .fetch();
    if (settings.length === 0) {
      return getDefaultUnits();
    }

    return settings[0].value === '1' ? 'imperial' : 'metric';
  }

  static async setUseBfForCalculations(value: boolean) {
    await SettingsService.setBooleanSetting(USE_BF_FOR_CALCULATIONS_SETTING_TYPE, value);
  }

  static async setUnits(units: 'metric' | 'imperial') {
    const now = Date.now();

    const existingUnitsSetting = await database
      .get<Setting>('settings')
      .query(Q.where('type', UNITS_SETTING_TYPE), Q.where('deleted_at', Q.eq(null)))
      .fetch();

    const unitsValue = units === 'imperial' ? 1 : 0;

    await database.write(async () => {
      if (existingUnitsSetting.length > 0) {
        await existingUnitsSetting[0].update((setting) => {
          setting.value = unitsValue.toString();
          setting.updatedAt = now;
        });
      } else {
        await database.get<Setting>('settings').create((setting) => {
          setting.type = UNITS_SETTING_TYPE;
          setting.value = unitsValue.toString();
          setting.createdAt = now;
          setting.updatedAt = now;
        });
      }
    });
  }

  static async getThemePreference(): Promise<ThemeOption> {
    return normalizeThemeOption(
      await SettingsService.getStringSetting(THEME_SETTING_TYPE, 'system')
    );
  }

  static async setInitialTheme(theme: ThemeOption): Promise<void> {
    await database.write(async () => {
      const settings = database.get<Setting>('settings');
      const stored = await settings
        .query(Q.where('type', THEME_SETTING_TYPE), Q.where('deleted_at', Q.eq(null)))
        .fetchCount();

      if (stored > 0) {
        return;
      }

      const now = Date.now();
      await settings.create((setting) => {
        setting.type = THEME_SETTING_TYPE;
        setting.value = theme;
        setting.createdAt = now;
        setting.updatedAt = now;
      });
    });
  }

  static async setTheme(theme: ThemeOption) {
    const now = Date.now();

    const existingThemeSetting = await database
      .get<Setting>('settings')
      .query(Q.where('type', THEME_SETTING_TYPE), Q.where('deleted_at', Q.eq(null)))
      .fetch();

    await database.write(async () => {
      if (existingThemeSetting.length > 0) {
        await existingThemeSetting[0].update((setting) => {
          setting.value = theme;
          setting.updatedAt = now;
        });
      } else {
        await database.get<Setting>('settings').create((setting) => {
          setting.type = THEME_SETTING_TYPE;
          setting.value = theme;
          setting.createdAt = now;
          setting.updatedAt = now;
        });
      }
    });
  }

  static async setConnectHealthData(value: boolean) {
    await SettingsService.setBooleanSetting(CONNECT_HEALTH_DATA_SETTING_TYPE, value);
  }

  static async setReadHealthData(value: boolean) {
    await SettingsService.setBooleanSetting(READ_HEALTH_DATA_SETTING_TYPE, value);
  }

  static async setWriteHealthData(value: boolean) {
    await SettingsService.setBooleanSetting(WRITE_HEALTH_DATA_SETTING_TYPE, value);
  }

  static async setAnonymousBugReport(value: boolean) {
    await SettingsService.setBooleanSetting(ANONYMOUS_BUG_REPORT_SETTING_TYPE, value);
    await syncCrashReporting(value);
  }

  static async getAnonymousBugReport(): Promise<boolean> {
    const settings = await database
      .get<Setting>('settings')
      .query(Q.where('type', ANONYMOUS_BUG_REPORT_SETTING_TYPE), Q.where('deleted_at', Q.eq(null)))
      .fetch();

    let value = true;

    if (settings.length > 0) {
      const mostRecent = settings.reduce((latest, current) =>
        current.updatedAt > latest.updatedAt ? current : latest
      );

      value = mostRecent.value === 'true';
    }

    void syncCrashReporting(value);

    return value;
  }

  static async setGoogleGeminiApiKey(value: string) {
    await SettingsService.setEncryptedStringSetting(GOOGLE_GEMINI_API_KEY_SETTING_TYPE, value);
  }

  static async setGoogleGeminiModel(value: string) {
    await SettingsService.setStringSetting(GOOGLE_GEMINI_MODEL_SETTING_TYPE, value);
  }

  static async setOpenAiApiKey(value: string) {
    await SettingsService.setEncryptedStringSetting(OPENAI_API_KEY_SETTING_TYPE, value);
  }

  static async setOpenAiModel(value: string) {
    await SettingsService.setStringSetting(OPENAI_MODEL_SETTING_TYPE, value);
  }

  static async setClaudeApiKey(value: string) {
    await SettingsService.setEncryptedStringSetting(CLAUDE_API_KEY_SETTING_TYPE, value);
  }

  static async setLocalLlmApiKey(value: string) {
    await SettingsService.setEncryptedStringSetting(LOCAL_LLM_API_KEY_SETTING_TYPE, value);
  }

  static async setLocalLlmModel(value: string) {
    await SettingsService.setStringSetting(LOCAL_LLM_MODEL_SETTING_TYPE, value);
  }

  static async setLocalLlmBaseUrl(value: string) {
    await SettingsService.setStringSetting(LOCAL_LLM_BASE_URL_SETTING_TYPE, value);
  }

  static async setEnableGoogleGemini(value: boolean) {
    try {
      await SettingsService.setBooleanSetting(ENABLE_GOOGLE_GEMINI_SETTING_TYPE, value);
    } catch (error) {
      console.error('[SettingsService] Error in setEnableGoogleGemini:', error);
      throw error;
    }
  }

  static async setEnableOpenAi(value: boolean) {
    try {
      await SettingsService.setBooleanSetting(ENABLE_OPENAI_SETTING_TYPE, value);
    } catch (error) {
      console.error('[SettingsService] Error in setEnableOpenAi:', error);
      throw error;
    }
  }

  static async setEnableLocalLlm(value: boolean) {
    try {
      await SettingsService.setBooleanSetting(ENABLE_LOCAL_LLM_SETTING_TYPE, value);
    } catch (error) {
      console.error('[SettingsService] Error in setEnableLocalLlm:', error);
      throw error;
    }
  }

  static async setDailyNutritionInsights(value: boolean) {
    try {
      await SettingsService.setBooleanSetting(DAILY_NUTRITION_INSIGHTS_SETTING_TYPE, value);
    } catch (error) {
      console.error('[SettingsService] Error in setDailyNutritionInsights:', error);
      throw error;
    }
  }

  static async setWorkoutInsights(value: boolean) {
    try {
      await SettingsService.setBooleanSetting(WORKOUT_INSIGHTS_SETTING_TYPE, value);
    } catch (error) {
      console.error('[SettingsService] Error in setWorkoutInsights:', error);
      throw error;
    }
  }

  static async setNotifications(value: boolean) {
    await SettingsService.setBooleanSetting(NOTIFICATIONS_SETTING_TYPE, value);
  }

  static async setNotificationsWorkoutReminders(value: boolean) {
    await SettingsService.setBooleanSetting(NOTIFICATIONS_WORKOUT_REMINDERS_SETTING_TYPE, value);
  }

  static async setNotificationsActiveWorkout(value: boolean) {
    await SettingsService.setBooleanSetting(NOTIFICATIONS_ACTIVE_WORKOUT_SETTING_TYPE, value);
  }

  static async setNotificationsNutritionOverview(value: boolean) {
    await SettingsService.setBooleanSetting(NOTIFICATIONS_NUTRITION_OVERVIEW_SETTING_TYPE, value);
  }

  static async setNotificationsMenstrualCycle(value: boolean) {
    await SettingsService.setBooleanSetting(NOTIFICATIONS_MENSTRUAL_CYCLE_SETTING_TYPE, value);
  }

  static async setNotificationsRestTimer(value: boolean) {
    await SettingsService.setBooleanSetting(NOTIFICATIONS_REST_TIMER_SETTING_TYPE, value);
  }

  static async setNotificationsWorkoutDuration(value: boolean) {
    await SettingsService.setBooleanSetting(NOTIFICATIONS_WORKOUT_DURATION_SETTING_TYPE, value);
  }

  static async setCoachConversationContext(value: 'general' | 'exercise' | 'nutrition') {
    await SettingsService.setStringSetting(CONVERSATION_CONTEXT, value);
  }

  static async setUseOcrBeforeAi(value: boolean) {
    await SettingsService.setBooleanSetting(USE_OCR_BEFORE_AI_SETTING_TYPE, value);
  }

  static async setSendFoundationFoodsToLlm(value: boolean) {
    await SettingsService.setBooleanSetting(SEND_FOUNDATION_FOODS_TO_LLM_SETTING_TYPE, value);
  }

  static async setCoachQuickSettings(settings: CoachQuickSettingsUpdate) {
    const updates: SettingValueUpdate[] = [
      {
        type: SETTINGS.thinkingLevel.type,
        value: SETTINGS.thinkingLevel.serialize(settings.thinkingLevel),
      },
      {
        type: SEND_FOUNDATION_FOODS_TO_LLM_SETTING_TYPE,
        value: settings.sendFoundationFoodsToLlm.toString(),
      },
      {
        type: NUTRITION_LOG_HISTORY_DAYS_SETTING_TYPE,
        value: settings.nutritionLogHistoryDays,
      },
      {
        type: WORKOUT_HISTORY_DAYS_SETTING_TYPE,
        value: settings.workoutHistoryDays,
      },
    ];

    if (settings.useOcrBeforeAi !== undefined) {
      updates.push({
        type: USE_OCR_BEFORE_AI_SETTING_TYPE,
        value: settings.useOcrBeforeAi.toString(),
      });
    }

    await SettingsService.setSettingValues(updates);
  }

  static async setDumpLlmRequests(value: boolean) {
    await SettingsService.setBooleanSetting(DUMP_LLM_REQUESTS_SETTING_TYPE, value);
  }

  static async setBleGenerateChartPayload(value: boolean) {
    await SettingsService.setBooleanSetting(BLE_GENERATE_CHART_PAYLOAD_SETTING_TYPE, value);
  }

  static async setLanguage(language: string) {
    await SettingsService.setStringSetting(LANGUAGE_SETTING_TYPE, language);
  }

  static async getLanguage(): Promise<string> {
    const settings = await database
      .get<Setting>('settings')
      .query(Q.where('type', LANGUAGE_SETTING_TYPE), Q.where('deleted_at', Q.eq(null)))
      .fetch();

    if (settings.length === 0) {
      return DEFAULT_LANG;
    }

    return settings[0].value;
  }

  static async getGoogleGeminiApiKey(): Promise<string> {
    return SettingsService.getEncryptedStringSetting(GOOGLE_GEMINI_API_KEY_SETTING_TYPE);
  }

  static async getGoogleGeminiModel(): Promise<string> {
    return SettingsService.getStringSetting(GOOGLE_GEMINI_MODEL_SETTING_TYPE, '');
  }

  static async getOpenAiApiKey(): Promise<string> {
    return SettingsService.getEncryptedStringSetting(OPENAI_API_KEY_SETTING_TYPE);
  }

  static async getOpenAiModel(): Promise<string> {
    return SettingsService.getStringSetting(OPENAI_MODEL_SETTING_TYPE, '');
  }

  static async getClaudeApiKey(): Promise<string> {
    return SettingsService.getEncryptedStringSetting(CLAUDE_API_KEY_SETTING_TYPE);
  }

  static async getLocalLlmApiKey(): Promise<string> {
    return SettingsService.getEncryptedStringSetting(LOCAL_LLM_API_KEY_SETTING_TYPE);
  }

  static async getLocalLlmModel(): Promise<string> {
    return SettingsService.getStringSetting(LOCAL_LLM_MODEL_SETTING_TYPE, '');
  }

  static async getLocalLlmBaseUrl(): Promise<string> {
    return SettingsService.getStringSetting(LOCAL_LLM_BASE_URL_SETTING_TYPE, '');
  }

  static async getEnableGoogleGemini(): Promise<boolean> {
    return SettingsService.getBooleanSetting(ENABLE_GOOGLE_GEMINI_SETTING_TYPE, true);
  }

  static async getEnableOpenAi(): Promise<boolean> {
    return SettingsService.getBooleanSetting(ENABLE_OPENAI_SETTING_TYPE, true);
  }

  static async getEnableLocalLlm(): Promise<boolean> {
    return SettingsService.getBooleanSetting(ENABLE_LOCAL_LLM_SETTING_TYPE, false);
  }

  static async getNotifications(): Promise<boolean> {
    return SettingsService.getBooleanSetting(NOTIFICATIONS_SETTING_TYPE, false);
  }

  static async getNotificationsWorkoutReminders(): Promise<boolean> {
    return SettingsService.getBooleanSetting(NOTIFICATIONS_WORKOUT_REMINDERS_SETTING_TYPE, false);
  }

  static async getNotificationsActiveWorkout(): Promise<boolean> {
    return SettingsService.getBooleanSetting(NOTIFICATIONS_ACTIVE_WORKOUT_SETTING_TYPE, false);
  }

  static async getNotificationsNutritionOverview(): Promise<boolean> {
    return SettingsService.getBooleanSetting(NOTIFICATIONS_NUTRITION_OVERVIEW_SETTING_TYPE, false);
  }

  static async getNotificationsMenstrualCycle(): Promise<boolean> {
    return SettingsService.getBooleanSetting(NOTIFICATIONS_MENSTRUAL_CYCLE_SETTING_TYPE, false);
  }

  static async getNotificationsRestTimer(): Promise<boolean> {
    return SettingsService.getBooleanSetting(NOTIFICATIONS_REST_TIMER_SETTING_TYPE, false);
  }

  static async getNotificationsWorkoutDuration(): Promise<boolean> {
    return SettingsService.getBooleanSetting(NOTIFICATIONS_WORKOUT_DURATION_SETTING_TYPE, false);
  }

  static async getNotificationPreferences(): Promise<NotificationPreferences> {
    return parseNotificationPreferences(
      await SettingsService.getStringSetting(NOTIFICATION_PREFERENCES_SETTING_TYPE, '')
    );
  }

  static async updateNotificationPreferences(
    patch: Partial<NotificationPreferences>
  ): Promise<NotificationPreferences> {
    const next = parseNotificationPreferences(
      JSON.stringify({ ...(await SettingsService.getNotificationPreferences()), ...patch })
    );
    await SettingsService.setStringSetting(
      NOTIFICATION_PREFERENCES_SETTING_TYPE,
      JSON.stringify(next)
    );

    return next;
  }

  static async getComebackState(): Promise<ComebackState> {
    return SettingsService.get(SETTINGS.comebackState);
  }

  static updateComebackState(
    patchOrUpdater: Partial<ComebackState> | ((current: ComebackState) => ComebackState)
  ): Promise<ComebackState> {
    return comebackQueue.run(async () => {
      const current = await SettingsService.getComebackState();
      const candidate =
        typeof patchOrUpdater === 'function'
          ? patchOrUpdater(current)
          : { ...current, ...patchOrUpdater };
      const next = parseComebackState(serializeComebackState(candidate));
      await SettingsService.set(SETTINGS.comebackState, next);

      return next;
    });
  }

  static updateCoachCustomPersona(patch: Partial<CustomCoachPersona>): Promise<CustomCoachPersona> {
    return coachPersonaQueue.run(async () => {
      const current = await SettingsService.get(SETTINGS.coachCustomPersona);
      const next = normalizeCustomPersona({ ...current, ...patch });
      await SettingsService.set(SETTINGS.coachCustomPersona, next);

      return next;
    });
  }

  static async getCoachConversationContext(): Promise<'general' | 'exercise' | 'nutrition'> {
    return (await SettingsService.getStringSetting(CONVERSATION_CONTEXT, 'general')) as unknown as
      'general' | 'exercise' | 'nutrition';
  }

  static async getSendFoundationFoodsToLlm(): Promise<boolean> {
    return SettingsService.getBooleanSetting(SEND_FOUNDATION_FOODS_TO_LLM_SETTING_TYPE, true);
  }

  static async getIncludeFiberInCarbs(): Promise<boolean> {
    return SettingsService.getBooleanSetting(INCLUDE_FIBER_IN_CARBS_SETTING_TYPE, true);
  }

  static async setIncludeFiberInCarbs(value: boolean) {
    await SettingsService.setBooleanSetting(INCLUDE_FIBER_IN_CARBS_SETTING_TYPE, value);
  }

  static async getDumpLlmRequests(): Promise<boolean> {
    return SettingsService.getBooleanSetting(DUMP_LLM_REQUESTS_SETTING_TYPE, false);
  }

  static async getBleGenerateChartPayload(): Promise<boolean> {
    return SettingsService.getBooleanSetting(BLE_GENERATE_CHART_PAYLOAD_SETTING_TYPE, false);
  }

  static async getDailyNutritionInsights(): Promise<boolean> {
    return SettingsService.getBooleanSetting(DAILY_NUTRITION_INSIGHTS_SETTING_TYPE, false);
  }

  static async getWorkoutInsights(): Promise<boolean> {
    return SettingsService.getBooleanSetting(WORKOUT_INSIGHTS_SETTING_TYPE, false);
  }

  static async setFoodSearchSource(source: FoodSearchSource) {
    await SettingsService.setStringSetting(
      FOOD_SEARCH_SOURCE_SETTING_TYPE,
      normalizeFoodSearchSource(source)
    );
  }

  static async setNutritionLogHistoryDays(days: NutritionLogHistoryDays) {
    await SettingsService.setStringSetting(NUTRITION_LOG_HISTORY_DAYS_SETTING_TYPE, days);
  }

  static async setWorkoutHistoryDays(days: WorkoutHistoryDays) {
    await SettingsService.setStringSetting(WORKOUT_HISTORY_DAYS_SETTING_TYPE, days);
  }

  static async setChartTooltipPosition(position: 'left' | 'right') {
    await SettingsService.setStringSetting(CHART_TOOLTIP_POSITION_SETTING_TYPE, position);
  }

  static async setMaxAiMemories(value: number) {
    await SettingsService.setStringSetting(MAX_AI_MEMORIES_SETTING_TYPE, value.toString());
  }

  static async setShowDailyMoodPrompt(value: boolean) {
    await SettingsService.setBooleanSetting(SHOW_DAILY_MOOD_PROMPT_SETTING_TYPE, value);
  }

  static async setShowDailyWaterPrompt(value: boolean) {
    await SettingsService.setBooleanSetting(SHOW_DAILY_WATER_PROMPT_SETTING_TYPE, value);
  }

  static async setShowDailySupplementPrompt(value: boolean) {
    await SettingsService.setBooleanSetting(SHOW_DAILY_SUPPLEMENT_PROMPT_SETTING_TYPE, value);
  }

  static async getShowDailyWaterPrompt(): Promise<boolean> {
    return SettingsService.getBooleanSetting(SHOW_DAILY_WATER_PROMPT_SETTING_TYPE, true);
  }

  static async setLastHomeWaterPromptAnsweredDay(dayStartMs: number) {
    await SettingsService.setStringSetting(
      LAST_HOME_WATER_PROMPT_ANSWERED_DAY_SETTING_TYPE,
      dayStartMs.toString()
    );
  }

  static async getLastHomeWaterPromptAnsweredDay(): Promise<number | null> {
    const raw = await SettingsService.getStringSetting(
      LAST_HOME_WATER_PROMPT_ANSWERED_DAY_SETTING_TYPE,
      ''
    );
    const parsed = Number.parseInt(raw, 10);
    return Number.isFinite(parsed) ? parsed : null;
  }

  static async setAlwaysAllowFoodEditing(value: boolean) {
    await SettingsService.setBooleanSetting(ALWAYS_ALLOW_FOOD_EDITING_SETTING_TYPE, value);
  }

  static async setShowWeightPrediction(value: boolean) {
    await SettingsService.setBooleanSetting(SHOW_WEIGHT_PREDICTION_SETTING_TYPE, value);
  }

  static async setRequireExportEncryption(value: boolean) {
    await SettingsService.setBooleanSetting(REQUIRE_EXPORT_ENCRYPTION_SETTING_TYPE, value);
  }

  static async setDisableMinimumCalories(value: boolean) {
    await SettingsService.setBooleanSetting(DISABLE_MINIMUM_CALORIES_SETTING_TYPE, value);
  }

  static async migrateRequireExportEncryptionDefault() {
    const existing = await database
      .get<Setting>('settings')
      .query(
        Q.where('type', REQUIRE_EXPORT_ENCRYPTION_SETTING_TYPE),
        Q.where('deleted_at', Q.eq(null))
      )
      .fetch();

    if (existing.length === 0) {
      await SettingsService.setBooleanSetting(REQUIRE_EXPORT_ENCRYPTION_SETTING_TYPE, true);
    }
  }

  static async getRequireExportEncryption(): Promise<boolean> {
    return SettingsService.getBooleanSetting(REQUIRE_EXPORT_ENCRYPTION_SETTING_TYPE, true);
  }

  static async getDisableMinimumCalories(): Promise<boolean> {
    return SettingsService.getBooleanSetting(DISABLE_MINIMUM_CALORIES_SETTING_TYPE, false);
  }

  static async getUseBfForCalculations(): Promise<boolean> {
    return SettingsService.getBooleanSetting(USE_BF_FOR_CALCULATIONS_SETTING_TYPE, false);
  }

  static async getAlwaysAllowFoodEditing(): Promise<boolean> {
    return SettingsService.getBooleanSetting(ALWAYS_ALLOW_FOOD_EDITING_SETTING_TYPE, false);
  }

  static async setAdvancedDataManagement(value: boolean) {
    await SettingsService.setBooleanSetting(ADVANCED_DATA_MANAGEMENT_SETTING_TYPE, value);
  }

  static async setIntuitiveEatingMode(value: boolean) {
    await SettingsService.setBooleanSetting(INTUITIVE_EATING_MODE_SETTING_TYPE, value);
  }

  static async getIntuitiveEatingMode(): Promise<boolean> {
    return SettingsService.getBooleanSetting(INTUITIVE_EATING_MODE_SETTING_TYPE, false);
  }

  static async resetCycleSettings() {
    await SettingsService.resetToDefaults([
      SETTINGS.cycleShowPredictions,
      SETTINGS.cycleShowFertility,
      SETTINGS.cycleNotificationStyle,
      SETTINGS.cycleQuickLog,
      SETTINGS.cyclePinSuggested,
      SETTINGS.cycleVariabilityHintDismissed,
    ]);
  }

  static async setEnableFastedDay(value: boolean) {
    await SettingsService.setBooleanSetting(ENABLE_FASTED_DAY_SETTING_TYPE, value);
  }

  static async getEnableFastedDay(): Promise<boolean> {
    return SettingsService.getBooleanSetting(ENABLE_FASTED_DAY_SETTING_TYPE, false);
  }

  static async getProgressionMode(): Promise<ProgressionMode> {
    return (await SettingsService.getStringSetting(
      PROGRESSION_MODE_SETTING_TYPE,
      'reps_first'
    )) as ProgressionMode;
  }

  static async setProgressionMode(mode: ProgressionMode) {
    await SettingsService.setStringSetting(PROGRESSION_MODE_SETTING_TYPE, mode);
  }

  static async getHomeSummaryCard(): Promise<HomeSummaryCard> {
    return (await SettingsService.getStringSetting(
      HOME_SUMMARY_CARD_SETTING_TYPE,
      'daily_summary'
    )) as HomeSummaryCard;
  }

  static async setHomeSummaryCard(card: HomeSummaryCard) {
    await SettingsService.setStringSetting(HOME_SUMMARY_CARD_SETTING_TYPE, card);
  }

  static async getHomeActions(): Promise<string> {
    return await SettingsService.getStringSetting(HOME_ACTIONS_SETTING_TYPE, '');
  }

  static async setHomeActions(keys: readonly HomeActionKey[]) {
    await SettingsService.setStringSetting(
      HOME_ACTIONS_SETTING_TYPE,
      JSON.stringify(keys.slice(0, MAX_HOME_ACTIONS))
    );
  }

  static async setNutritionDisplay(value: string) {
    await SettingsService.setStringSetting(NUTRITION_DISPLAY_SETTING_TYPE, value);
  }

  static async getNutritionDisplay(): Promise<string> {
    return SettingsService.getStringSetting(NUTRITION_DISPLAY_SETTING_TYPE, '11111');
  }

  static async getMaxAiMemories(): Promise<number> {
    const value = await SettingsService.getStringSetting(MAX_AI_MEMORIES_SETTING_TYPE, '50');
    return parseInt(value, 10) || 50;
  }

  static async getFoodSearchSource(): Promise<FoodSearchSource> {
    return normalizeFoodSearchSource(
      await SettingsService.getStringSetting(
        FOOD_SEARCH_SOURCE_SETTING_TYPE,
        DEFAULT_FOOD_SEARCH_SOURCE
      )
    );
  }

  static async getNutritionLogHistoryDays(): Promise<NutritionLogHistoryDays> {
    return (await SettingsService.getStringSetting(
      NUTRITION_LOG_HISTORY_DAYS_SETTING_TYPE,
      'none'
    )) as NutritionLogHistoryDays;
  }

  static async getWorkoutHistoryDays(): Promise<WorkoutHistoryDays> {
    return (await SettingsService.getStringSetting(
      WORKOUT_HISTORY_DAYS_SETTING_TYPE,
      'none'
    )) as WorkoutHistoryDays;
  }

  static async get<T>(setting: SettingDefinition<T>): Promise<T> {
    const raw = await SettingsService.getRawSetting(setting.type);
    return raw === undefined ? setting.defaultValue : setting.parse(raw);
  }

  static observe<T>(setting: SettingDefinition<T>): Observable<T> {
    return database
      .get<Setting>('settings')
      .query(Q.where('type', setting.type), Q.where('deleted_at', Q.eq(null)))
      .observeWithColumns(['value'])
      .pipe(
        map((rows) => {
          const newest = rows.reduce<Setting | null>(
            (latest, row) => (latest === null || row.updatedAt > latest.updatedAt ? row : latest),
            null
          );

          return newest?.value == null ? setting.defaultValue : setting.parse(newest.value);
        })
      );
  }

  static async set<T>(setting: SettingDefinition<T>, value: T): Promise<void> {
    await SettingsService.setSettingValues([
      { type: setting.type, value: setting.serialize(value) },
    ]);
  }

  static async resetToDefaults(settings: readonly SettingDefinition<any>[]): Promise<void> {
    await SettingsService.setSettingValues(
      settings.map((setting) => ({
        type: setting.type,
        value: setting.serialize(setting.defaultValue),
      }))
    );
  }

  private static async getRawSetting(type: string): Promise<string | undefined> {
    const settings = await database
      .get<Setting>('settings')
      .query(Q.where('type', type), Q.where('deleted_at', Q.eq(null)))
      .fetch();

    if (settings.length === 0) {
      return undefined;
    }

    const mostRecent = settings.reduce((latest, current) =>
      current.updatedAt > latest.updatedAt ? current : latest
    );

    return mostRecent.value ?? undefined;
  }

  private static async getStringSetting(type: string, defaultValue: string): Promise<string> {
    return (await SettingsService.getRawSetting(type)) ?? defaultValue;
  }

  private static async getBooleanSetting(type: string, defaultValue: boolean): Promise<boolean> {
    const raw = await SettingsService.getRawSetting(type);
    return raw === undefined ? defaultValue : raw === 'true';
  }

  private static async setBooleanSetting(type: string, value: boolean) {
    await SettingsService.setSettingValues([{ type, value: value.toString() }]);
  }

  static async getNavSlot(slot: 1 | 2 | 3): Promise<NavItemKey> {
    const defaults: Record<1 | 2 | 3, NavItemKey> = {
      1: FOCUS_PRESETS.both.navSlot1,
      2: FOCUS_PRESETS.both.navSlot2,
      3: FOCUS_PRESETS.both.navSlot3,
    };
    let type = NAV_SLOT_3_SETTING_TYPE;
    if (slot === 1) {
      type = NAV_SLOT_1_SETTING_TYPE;
    } else if (slot === 2) {
      type = NAV_SLOT_2_SETTING_TYPE;
    }

    const value = await SettingsService.getStringSetting(type, defaults[slot]);
    return value as NavItemKey;
  }

  static async setNavSlot(slot: 1 | 2 | 3, item: NavItemKey) {
    let type = NAV_SLOT_3_SETTING_TYPE;
    if (slot === 1) {
      type = NAV_SLOT_1_SETTING_TYPE;
    } else if (slot === 2) {
      type = NAV_SLOT_2_SETTING_TYPE;
    }

    await SettingsService.setStringSetting(type, item);
  }

  static async swapNavSlots(
    slotA: 1 | 2 | 3,
    itemA: NavItemKey,
    slotB: 1 | 2 | 3,
    itemB: NavItemKey
  ) {
    let typeA = NAV_SLOT_3_SETTING_TYPE;
    if (slotA === 1) {
      typeA = NAV_SLOT_1_SETTING_TYPE;
    } else if (slotA === 2) {
      typeA = NAV_SLOT_2_SETTING_TYPE;
    }

    let typeB = NAV_SLOT_3_SETTING_TYPE;
    if (slotB === 1) {
      typeB = NAV_SLOT_1_SETTING_TYPE;
    } else if (slotB === 2) {
      typeB = NAV_SLOT_2_SETTING_TYPE;
    }

    const now = Date.now();
    const [existingA, existingB] = await Promise.all([
      database
        .get<Setting>('settings')
        .query(Q.where('type', typeA), Q.where('deleted_at', Q.eq(null)))
        .fetch(),
      database
        .get<Setting>('settings')
        .query(Q.where('type', typeB), Q.where('deleted_at', Q.eq(null)))
        .fetch(),
    ]);

    await database.write(async () => {
      if (existingA.length > 0) {
        await existingA[0].update((s) => {
          s.value = itemA;
          s.updatedAt = now;
        });
      } else {
        await database.get<Setting>('settings').create((s) => {
          s.type = typeA as SettingType;
          s.value = itemA;
          s.createdAt = now;
          s.updatedAt = now;
        });
      }

      if (existingB.length > 0) {
        await existingB[0].update((s) => {
          s.value = itemB;
          s.updatedAt = now;
        });
      } else {
        await database.get<Setting>('settings').create((s) => {
          s.type = typeB as SettingType;
          s.value = itemB;
          s.createdAt = now;
          s.updatedAt = now;
        });
      }
    });
  }

  static async migrateApiKeysToEncrypted(): Promise<void> {
    await Promise.all([
      SettingsService.migrateApiKey(GOOGLE_GEMINI_API_KEY_SETTING_TYPE),
      SettingsService.migrateApiKey(OPENAI_API_KEY_SETTING_TYPE),
      SettingsService.migrateApiKey(CLAUDE_API_KEY_SETTING_TYPE),
      SettingsService.migrateApiKey(LOCAL_LLM_API_KEY_SETTING_TYPE),
    ]);
  }

  private static async migrateApiKey(type: string): Promise<void> {
    const raw = await SettingsService.getStringSetting(type, '');
    if (!raw) {
      return;
    }

    const decrypted = await decryptDatabaseValue(raw);
    if (decrypted) {
      return;
    }

    await SettingsService.setEncryptedStringSetting(type, raw);
  }

  private static async getEncryptedStringSetting(type: string): Promise<string> {
    const raw = await SettingsService.getStringSetting(type, '');
    if (!raw) {
      return '';
    }

    const decrypted = await decryptDatabaseValue(raw);
    return decrypted || raw;
  }

  private static async setEncryptedStringSetting(type: string, value: string) {
    const encrypted = await encryptOptionalString(value);
    await SettingsService.setStringSetting(type, encrypted);
  }

  static async setUseOnDeviceAi(value: boolean) {
    await SettingsService.setBooleanSetting(USE_ON_DEVICE_AI_SETTING_TYPE, value);
  }

  static async enableOnDeviceAi(engine: 'apple' | 'gguf'): Promise<void> {
    await SettingsService.setSettingValues([
      { type: USE_ON_DEVICE_AI_SETTING_TYPE, value: 'true' },
      { type: SETTINGS.onDeviceEngine.type, value: SETTINGS.onDeviceEngine.serialize(engine) },
    ]);
  }

  static async getUseOnDeviceAi(): Promise<boolean> {
    return SettingsService.getBooleanSetting(USE_ON_DEVICE_AI_SETTING_TYPE, false);
  }

  static async setUseMusclogFreeTier(value: boolean) {
    await SettingsService.setBooleanSetting(USE_MUSCLOG_FREE_TIER_SETTING_TYPE, value);
  }

  static async getUseMusclogFreeTier(): Promise<boolean> {
    return SettingsService.getBooleanSetting(USE_MUSCLOG_FREE_TIER_SETTING_TYPE, false);
  }

  private static async setStringSetting(type: string, value: string) {
    await SettingsService.setSettingValues([{ type, value }]);
  }

  static async setSettingValues(updates: readonly SettingValueUpdate[]) {
    const now = Date.now();
    const dedupedUpdates = Array.from(
      updates
        .reduce(
          (map, update) => map.set(update.type, update),
          new Map<string, SettingValueUpdate>()
        )
        .values()
    );

    const existingByType = await Promise.all(
      dedupedUpdates.map(async (update) => ({
        update,
        existingSettings: await database
          .get<Setting>('settings')
          .query(Q.where('type', update.type), Q.where('deleted_at', Q.eq(null)))
          .fetch(),
      }))
    );

    await database.write(async () => {
      for (const { update, existingSettings } of existingByType) {
        if (existingSettings.length > 0) {
          const mostRecent = existingSettings.reduce((latest, current) =>
            current.updatedAt > latest.updatedAt ? current : latest
          );

          await mostRecent.update((setting) => {
            setting.value = update.value;
            setting.updatedAt = now;
          });

          if (existingSettings.length > 1) {
            for (const setting of existingSettings) {
              if (setting.id !== mostRecent.id) {
                await setting.update((s) => {
                  s.deletedAt = now;
                });
              }
            }
          }

          continue;
        }

        await database.get<Setting>('settings').create((setting) => {
          setting.type = update.type as SettingType;
          setting.value = update.value;
          setting.createdAt = now;
          setting.updatedAt = now;
        });
      }
    });
  }
}

export default SettingsService;
