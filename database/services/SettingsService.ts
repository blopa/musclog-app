import { Q } from '@nozbe/watermelondb';
import type { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

import type { CustomCoachPersona } from '@/constants/coachPersonas';
import { type HomeActionKey, MAX_HOME_ACTIONS } from '@/constants/homeActions';
import {
  ENCRYPTED_SETTING_NAMES,
  type SettingDefinition,
  settingEntry,
  SETTINGS,
  type SettingWriteEntry,
} from '@/constants/settingDefinitions';
import {
  ANONYMOUS_BUG_REPORT_SETTING_TYPE,
  CHART_TOOLTIP_POSITION_SETTING_TYPE,
  CONVERSATION_CONTEXT,
  DAILY_NUTRITION_INSIGHTS_SETTING_TYPE,
  DEFAULT_FOOD_SEARCH_SOURCE,
  DUMP_LLM_REQUESTS_SETTING_TYPE,
  FOOD_SEARCH_SOURCE_SETTING_TYPE,
  type FoodSearchSource,
  HOME_ACTIONS_SETTING_TYPE,
  HOME_SUMMARY_CARD_SETTING_TYPE,
  type HomeSummaryCard,
  LANGUAGE_SETTING_TYPE,
  LAST_HOME_WATER_PROMPT_ANSWERED_DAY_SETTING_TYPE,
  MAX_AI_MEMORIES_SETTING_TYPE,
  NAV_SLOT_1_SETTING_TYPE,
  NAV_SLOT_2_SETTING_TYPE,
  NAV_SLOT_3_SETTING_TYPE,
  type NavItemKey,
  normalizeFoodSearchSource,
  NOTIFICATION_PREFERENCES_SETTING_TYPE,
  NOTIFICATIONS_SETTING_TYPE,
  NUTRITION_DISPLAY_SETTING_TYPE,
  NUTRITION_LOG_HISTORY_DAYS_SETTING_TYPE,
  type NutritionLogHistoryDays,
  PROGRESSION_MODE_SETTING_TYPE,
  type ProgressionMode,
  THEME_SETTING_TYPE,
  type ThemeOption,
  UNITS_SETTING_TYPE,
  USE_ON_DEVICE_AI_SETTING_TYPE,
  WORKOUT_HISTORY_DAYS_SETTING_TYPE,
  WORKOUT_INSIGHTS_SETTING_TYPE,
  type WorkoutHistoryDays,
} from '@/constants/settings';
import { commitPrepared } from '@/database/commitPrepared';
import { database } from '@/database/database-instance';
import { waitForBootMigrations } from '@/database/dbReady';
import { encryptOptionalString } from '@/database/encryptionHelpers';
import { flushWebDatabase } from '@/database/flushWebDatabase';
import Setting, { type SettingType } from '@/database/models/Setting';
import { prepareSoftDelete } from '@/database/prepareSoftDelete';
import { DEFAULT_LANG } from '@/lang/lang';
import type { ThinkingLevel } from '@/utils/aiThinkingLevel';
import type { ComebackState } from '@/utils/comeback/comebackState';
import { syncCrashReporting } from '@/utils/crashReporting';
import { decryptDatabaseValue } from '@/utils/encryption';
import {
  type NotificationPreferences,
  parseNotificationPreferences,
} from '@/utils/notificationPolicy';
import { createKeyedSerialQueue } from '@/utils/serialQueue';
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

const navSlotTypes = {
  1: NAV_SLOT_1_SETTING_TYPE,
  2: NAV_SLOT_2_SETTING_TYPE,
  3: NAV_SLOT_3_SETTING_TYPE,
} as const;

const settingUpdateQueue = createKeyedSerialQueue();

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

  static async setUnits(units: 'metric' | 'imperial') {
    const unitsValue = units === 'imperial' ? 1 : 0;

    await database.write(async () => {
      const now = Date.now();
      const existingUnitsSetting = await database
        .get<Setting>('settings')
        .query(Q.where('type', UNITS_SETTING_TYPE), Q.where('deleted_at', Q.eq(null)))
        .fetch();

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

  static async setTheme(theme: ThemeOption) {
    await SettingsService.setStringSetting(THEME_SETTING_TYPE, theme);
  }

  static async setAnonymousBugReport(value: boolean) {
    await SettingsService.setBooleanSetting(ANONYMOUS_BUG_REPORT_SETTING_TYPE, value);
    await syncCrashReporting(value);
    await flushWebDatabase();
  }

  static async getAnonymousBugReport(): Promise<boolean> {
    const value = await SettingsService.getBooleanSetting(ANONYMOUS_BUG_REPORT_SETTING_TYPE, true);
    void syncCrashReporting(value);

    return value;
  }

  static setGoogleGeminiApiKey(value: string) {
    return SettingsService.set(SETTINGS.googleGeminiApiKey, value);
  }

  static setGoogleGeminiModel(value: string) {
    return SettingsService.set(SETTINGS.googleGeminiModel, value);
  }

  static setOpenAiApiKey(value: string) {
    return SettingsService.set(SETTINGS.openAiApiKey, value);
  }

  static setOpenAiModel(value: string) {
    return SettingsService.set(SETTINGS.openAiModel, value);
  }

  static setClaudeApiKey(value: string) {
    return SettingsService.set(SETTINGS.claudeApiKey, value);
  }

  static setLocalLlmApiKey(value: string) {
    return SettingsService.set(SETTINGS.localLlmApiKey, value);
  }

  static setLocalLlmHeaders(value: string) {
    return SettingsService.set(SETTINGS.localLlmHeaders, value);
  }

  static setLocalLlmModel(value: string) {
    return SettingsService.set(SETTINGS.localLlmModel, value);
  }

  static setLocalLlmBaseUrl(value: string) {
    return SettingsService.set(SETTINGS.localLlmBaseUrl, value);
  }

  static setEnableGoogleGemini(value: boolean) {
    return SettingsService.set(SETTINGS.enableGoogleGemini, value);
  }

  static setEnableOpenAi(value: boolean) {
    return SettingsService.set(SETTINGS.enableOpenAi, value);
  }

  static setEnableLocalLlm(value: boolean) {
    return SettingsService.set(SETTINGS.enableLocalLlm, value);
  }

  static async setDailyNutritionInsights(value: boolean) {
    await SettingsService.setBooleanSetting(DAILY_NUTRITION_INSIGHTS_SETTING_TYPE, value);
  }

  static async setWorkoutInsights(value: boolean) {
    await SettingsService.setBooleanSetting(WORKOUT_INSIGHTS_SETTING_TYPE, value);
  }

  static async setNotifications(value: boolean) {
    await SettingsService.setBooleanSetting(NOTIFICATIONS_SETTING_TYPE, value);
  }

  static setNotificationsWorkoutReminders(value: boolean) {
    return SettingsService.set(SETTINGS.notificationsWorkoutReminders, value);
  }

  static setNotificationsActiveWorkout(value: boolean) {
    return SettingsService.set(SETTINGS.notificationsActiveWorkout, value);
  }

  static setNotificationsNutritionOverview(value: boolean) {
    return SettingsService.set(SETTINGS.notificationsNutritionOverview, value);
  }

  static setNotificationsMenstrualCycle(value: boolean) {
    return SettingsService.set(SETTINGS.notificationsMenstrualCycle, value);
  }

  static setNotificationsRestTimer(value: boolean) {
    return SettingsService.set(SETTINGS.notificationsRestTimer, value);
  }

  static setNotificationsWorkoutDuration(value: boolean) {
    return SettingsService.set(SETTINGS.notificationsWorkoutDuration, value);
  }

  static async setCoachConversationContext(value: 'general' | 'exercise' | 'nutrition') {
    await SettingsService.setStringSetting(CONVERSATION_CONTEXT, value);
  }

  static setSendFoundationFoodsToLlm(value: boolean) {
    return SettingsService.set(SETTINGS.sendFoundationFoodsToLlm, value);
  }

  static async setCoachQuickSettings(settings: CoachQuickSettingsUpdate) {
    const entries: SettingWriteEntry[] = [
      settingEntry(SETTINGS.thinkingLevel, settings.thinkingLevel),
      settingEntry(SETTINGS.sendFoundationFoodsToLlm, settings.sendFoundationFoodsToLlm),
      { type: NUTRITION_LOG_HISTORY_DAYS_SETTING_TYPE, value: settings.nutritionLogHistoryDays },
      { type: WORKOUT_HISTORY_DAYS_SETTING_TYPE, value: settings.workoutHistoryDays },
    ];

    if (settings.useOcrBeforeAi !== undefined) {
      entries.push(settingEntry(SETTINGS.useOcrBeforeAi, settings.useOcrBeforeAi));
    }

    await SettingsService.setSettings(entries);
  }

  static async setDumpLlmRequests(value: boolean) {
    await SettingsService.setBooleanSetting(DUMP_LLM_REQUESTS_SETTING_TYPE, value);
  }

  static setBleGenerateChartPayload(value: boolean) {
    return SettingsService.set(SETTINGS.bleGenerateChartPayload, value);
  }

  static async setLanguage(language: string) {
    await SettingsService.setStringSetting(LANGUAGE_SETTING_TYPE, language);
  }

  static getLanguage(): Promise<string> {
    return SettingsService.getStringSetting(LANGUAGE_SETTING_TYPE, DEFAULT_LANG);
  }

  static getGoogleGeminiApiKey(): Promise<string> {
    return SettingsService.get(SETTINGS.googleGeminiApiKey);
  }

  static getGoogleGeminiModel(): Promise<string> {
    return SettingsService.get(SETTINGS.googleGeminiModel);
  }

  static getOpenAiApiKey(): Promise<string> {
    return SettingsService.get(SETTINGS.openAiApiKey);
  }

  static getOpenAiModel(): Promise<string> {
    return SettingsService.get(SETTINGS.openAiModel);
  }

  static getClaudeApiKey(): Promise<string> {
    return SettingsService.get(SETTINGS.claudeApiKey);
  }

  static getLocalLlmApiKey(): Promise<string> {
    return SettingsService.get(SETTINGS.localLlmApiKey);
  }

  static getLocalLlmHeaders(): Promise<string> {
    return SettingsService.get(SETTINGS.localLlmHeaders);
  }

  static getLocalLlmModel(): Promise<string> {
    return SettingsService.get(SETTINGS.localLlmModel);
  }

  static getLocalLlmBaseUrl(): Promise<string> {
    return SettingsService.get(SETTINGS.localLlmBaseUrl);
  }

  static getEnableGoogleGemini(): Promise<boolean> {
    return SettingsService.get(SETTINGS.enableGoogleGemini);
  }

  static getEnableOpenAi(): Promise<boolean> {
    return SettingsService.get(SETTINGS.enableOpenAi);
  }

  static getEnableLocalLlm(): Promise<boolean> {
    return SettingsService.get(SETTINGS.enableLocalLlm);
  }

  static async getNotifications(): Promise<boolean> {
    return SettingsService.getBooleanSetting(NOTIFICATIONS_SETTING_TYPE, false);
  }

  static getNotificationsWorkoutReminders(): Promise<boolean> {
    return SettingsService.get(SETTINGS.notificationsWorkoutReminders);
  }

  static getNotificationsActiveWorkout(): Promise<boolean> {
    return SettingsService.get(SETTINGS.notificationsActiveWorkout);
  }

  static getNotificationsNutritionOverview(): Promise<boolean> {
    return SettingsService.get(SETTINGS.notificationsNutritionOverview);
  }

  static getNotificationsMenstrualCycle(): Promise<boolean> {
    return SettingsService.get(SETTINGS.notificationsMenstrualCycle);
  }

  static getNotificationsRestTimer(): Promise<boolean> {
    return SettingsService.get(SETTINGS.notificationsRestTimer);
  }

  static getNotificationsWorkoutDuration(): Promise<boolean> {
    return SettingsService.get(SETTINGS.notificationsWorkoutDuration);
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

  static async update<T>(setting: SettingDefinition<T>, updater: (current: T) => T): Promise<T> {
    await waitForBootMigrations();

    return settingUpdateQueue.run([setting.type], async () => {
      const current = await SettingsService.get(setting);
      const next = setting.parse(setting.serialize(updater(current)));
      await SettingsService.set(setting, next);

      return next;
    });
  }

  static updateComebackState(
    patchOrUpdater: Partial<ComebackState> | ((current: ComebackState) => ComebackState)
  ): Promise<ComebackState> {
    return SettingsService.update(SETTINGS.comebackState, (current) =>
      typeof patchOrUpdater === 'function'
        ? patchOrUpdater(current)
        : { ...current, ...patchOrUpdater }
    );
  }

  static updateCoachCustomPersona(patch: Partial<CustomCoachPersona>): Promise<CustomCoachPersona> {
    return SettingsService.update(SETTINGS.coachCustomPersona, (current) => ({
      ...current,
      ...patch,
    }));
  }

  static getSendFoundationFoodsToLlm(): Promise<boolean> {
    return SettingsService.get(SETTINGS.sendFoundationFoodsToLlm);
  }

  static setIncludeFiberInCarbs(value: boolean) {
    return SettingsService.set(SETTINGS.includeFiberInCarbs, value);
  }

  static async getDumpLlmRequests(): Promise<boolean> {
    return SettingsService.getBooleanSetting(DUMP_LLM_REQUESTS_SETTING_TYPE, false);
  }

  static async getBleGenerateChartPayload(): Promise<boolean> {
    return SettingsService.get(SETTINGS.bleGenerateChartPayload);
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

  static setShowDailyWaterPrompt(value: boolean) {
    return SettingsService.set(SETTINGS.showDailyWaterPrompt, value);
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

  static async migrateRequireExportEncryptionDefault() {
    if (
      (await SettingsService.getRawSetting(SETTINGS.requireExportEncryption.type)) === undefined
    ) {
      await SettingsService.set(SETTINGS.requireExportEncryption, true);
    }
  }

  static getRequireExportEncryption(): Promise<boolean> {
    return SettingsService.get(SETTINGS.requireExportEncryption);
  }

  static getDisableMinimumCalories(): Promise<boolean> {
    return SettingsService.get(SETTINGS.disableMinimumCalories);
  }

  static getUseBfForCalculations(): Promise<boolean> {
    return SettingsService.get(SETTINGS.useBfForCalculations);
  }

  static setIntuitiveEatingMode(value: boolean) {
    return SettingsService.set(SETTINGS.intuitiveEatingMode, value);
  }

  static getIntuitiveEatingMode(): Promise<boolean> {
    return SettingsService.get(SETTINGS.intuitiveEatingMode);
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

  static setEnableFastedDay(value: boolean) {
    return SettingsService.set(SETTINGS.enableFastedDay, value);
  }

  static getEnableFastedDay(): Promise<boolean> {
    return SettingsService.get(SETTINGS.enableFastedDay);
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
    if (raw === undefined) {
      return setting.defaultValue;
    }

    if (setting.encrypted) {
      if (!raw) {
        return setting.defaultValue;
      }

      const decrypted = await decryptDatabaseValue(raw);
      return setting.parse(decrypted || raw);
    }

    return setting.parse(raw);
  }

  static getRaw<T>(setting: SettingDefinition<T>): Promise<string | undefined> {
    return SettingsService.getRawSetting(setting.type);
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
    await SettingsService.setSettings([settingEntry(setting, value)]);
  }

  static async setSettings(entries: readonly SettingWriteEntry[]): Promise<void> {
    const updates = await Promise.all(
      entries.map(async ({ type, value, encrypted }) => ({
        type,
        value: encrypted ? await encryptOptionalString(value) : value,
      }))
    );
    await SettingsService.setSettingValues(updates);
  }

  static async resetToDefaults(settings: readonly SettingDefinition<any>[]): Promise<void> {
    await SettingsService.setSettings(
      settings.map((setting) => settingEntry(setting, setting.defaultValue))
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
    const defaultItem = FOCUS_PRESETS.both[`navSlot${slot}`];
    const value = await SettingsService.getStringSetting(navSlotTypes[slot], defaultItem);
    return value as NavItemKey;
  }

  static async setNavSlot(slot: 1 | 2 | 3, item: NavItemKey) {
    await SettingsService.setStringSetting(navSlotTypes[slot], item);
  }

  static async swapNavSlots(
    slotA: 1 | 2 | 3,
    itemA: NavItemKey,
    slotB: 1 | 2 | 3,
    itemB: NavItemKey
  ) {
    await SettingsService.setSettingValues([
      { type: navSlotTypes[slotA], value: itemA },
      { type: navSlotTypes[slotB], value: itemB },
    ]);
  }

  static async migrateApiKeysToEncrypted(): Promise<void> {
    await Promise.all(
      ENCRYPTED_SETTING_NAMES.map(async (name) => {
        const setting = SETTINGS[name];
        const raw = await SettingsService.getRawSetting(setting.type);
        if (!raw || (await decryptDatabaseValue(raw))) {
          return;
        }

        await SettingsService.set(setting, raw);
      })
    );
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

  static setUseMusclogFreeTier(value: boolean) {
    return SettingsService.set(SETTINGS.useMusclogFreeTier, value);
  }

  static getUseMusclogFreeTier(): Promise<boolean> {
    return SettingsService.get(SETTINGS.useMusclogFreeTier);
  }

  private static async setStringSetting(type: string, value: string) {
    await SettingsService.setSettingValues([{ type, value }]);
  }

  static setSettingValues(updates: readonly SettingValueUpdate[]) {
    return SettingsService.updateSettingValues(() => updates);
  }

  // Read dependent values inside the writer so another save cannot interleave with the patch.
  static async updateSettingValues(
    readUpdates: () => readonly SettingValueUpdate[] | Promise<readonly SettingValueUpdate[]>
  ) {
    await database.write(async () => {
      const updates = await readUpdates();
      const byType = new Map(updates.map(({ type, value }) => [type, value]));
      const settings = database.get<Setting>('settings');
      const groups = await Promise.all(
        Array.from(byType, async ([type, value]) => ({
          type,
          value,
          rows: await settings
            .query(Q.where('type', type), Q.where('deleted_at', Q.eq(null)))
            .fetch(),
        }))
      );

      const now = Date.now();
      await commitPrepared(
        database,
        groups.flatMap(({ rows }) => rows),
        () =>
          groups.flatMap(({ type, value, rows }) => {
            if (!rows.length) {
              return [
                settings.prepareCreate((setting) => {
                  setting.type = type as SettingType;
                  setting.value = value;
                  setting.createdAt = now;
                  setting.updatedAt = now;
                }),
              ];
            }

            const newest = rows.reduce((a, b) => (b.updatedAt > a.updatedAt ? b : a));
            return rows.map((row) => {
              if (row !== newest) {
                return prepareSoftDelete(row, now);
              }

              return row.prepareUpdate((setting) => {
                setting.value = value;
                setting.updatedAt = now;
              });
            });
          })
      );
    });
  }
}

export default SettingsService;
