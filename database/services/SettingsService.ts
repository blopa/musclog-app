import { Q } from '@nozbe/watermelondb';
import type { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

import type { CustomCoachPersona } from '@/constants/coachPersonas';
import {
  ENCRYPTED_SETTING_NAMES,
  type PlainSettingDefinition,
  type SettingDefinition,
  settingEntry,
  SETTINGS,
  type SettingWriteEntry,
} from '@/constants/settingDefinitions';
import {
  CONVERSATION_CONTEXT,
  DUMP_LLM_REQUESTS_SETTING_TYPE,
  LAST_HOME_WATER_PROMPT_ANSWERED_DAY_SETTING_TYPE,
  NAV_SLOT_1_SETTING_TYPE,
  NAV_SLOT_2_SETTING_TYPE,
  NAV_SLOT_3_SETTING_TYPE,
  type NavItemKey,
  NOTIFICATION_PREFERENCES_SETTING_TYPE,
  NUTRITION_LOG_HISTORY_DAYS_SETTING_TYPE,
  type NutritionLogHistoryDays,
  THEME_SETTING_TYPE,
  type ThemeOption,
  USE_ON_DEVICE_AI_SETTING_TYPE,
  WORKOUT_HISTORY_DAYS_SETTING_TYPE,
  type WorkoutHistoryDays,
} from '@/constants/settings';
import { commitPrepared } from '@/database/commitPrepared';
import { database } from '@/database/database-instance';
import { waitForBootMigrations } from '@/database/dbReady';
import { decodeSetting } from '@/database/decodeSetting';
import { encryptOptionalString } from '@/database/encryptionHelpers';
import { flushWebDatabase } from '@/database/flushWebDatabase';
import Setting, { type SettingType } from '@/database/models/Setting';
import { prepareSoftDelete } from '@/database/prepareSoftDelete';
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
  static async getThemePreference(): Promise<ThemeOption> {
    return normalizeThemeOption(
      await SettingsService.getStringSetting(THEME_SETTING_TYPE, 'system')
    );
  }

  static async setTheme(theme: ThemeOption) {
    await SettingsService.setStringSetting(THEME_SETTING_TYPE, theme);
  }

  static async setAnonymousBugReport(value: boolean) {
    await SettingsService.set(SETTINGS.anonymousBugReport, value);
    await syncCrashReporting(value);
    await flushWebDatabase();
  }

  static async getAnonymousBugReport(): Promise<boolean> {
    const value = await SettingsService.get(SETTINGS.anonymousBugReport);
    void syncCrashReporting(value);

    return value;
  }

  static async setCoachConversationContext(value: 'general' | 'exercise' | 'nutrition') {
    await SettingsService.setStringSetting(CONVERSATION_CONTEXT, value);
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

  static async getDumpLlmRequests(): Promise<boolean> {
    return SettingsService.getBooleanSetting(DUMP_LLM_REQUESTS_SETTING_TYPE, false);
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

  static async get<T>(setting: SettingDefinition<T>): Promise<T> {
    return decodeSetting(setting, await SettingsService.getRawSetting(setting.type));
  }

  static getRaw<T>(setting: SettingDefinition<T>): Promise<string | undefined> {
    return SettingsService.getRawSetting(setting.type);
  }

  static observe<T>(setting: PlainSettingDefinition<T>): Observable<T> {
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
