import { Observable } from 'rxjs';

import type { CustomCoachPersona } from '@/constants/coachPersonas';
import { type HomeActionKey, MAX_HOME_ACTIONS } from '@/constants/homeActions';
import {
  type SettingDefinition,
  SETTINGS,
  type SettingWriteEntry,
} from '@/constants/settingDefinitions';
import {
  DUMP_LLM_REQUESTS_SETTING_TYPE,
  LAST_HOME_WATER_PROMPT_ANSWERED_DAY_SETTING_TYPE,
  NOTIFICATION_PREFERENCES_SETTING_TYPE,
  type NutritionLogHistoryDays,
  type WorkoutHistoryDays,
} from '@/constants/settings';
import type { ThinkingLevel } from '@/utils/aiThinkingLevel';
import type { ComebackState } from '@/utils/comeback/comebackState';
import {
  type NotificationPreferences,
  parseNotificationPreferences,
} from '@/utils/notificationPolicy';

import { readPreviewSettings, setPreviewSetting, subscribePreviewSettings } from './settings';

const rawValues = new Map<string, string>();
function nameOf(type: string) {
  return Object.entries(SETTINGS).find(([, definition]) => definition.type === type)?.[0] ?? type;
}

function current<T>(setting: SettingDefinition<T>): T {
  const name = nameOf(setting.type);
  const state = readPreviewSettings() as Record<string, unknown>;
  return rawValues.has(setting.type)
    ? setting.parse(rawValues.get(setting.type)!)
    : name in state
      ? (state[name] as T)
      : setting.defaultValue;
}

async function set<T>(setting: SettingDefinition<T>, value: T) {
  rawValues.set(setting.type, setting.serialize(value));
  setPreviewSetting(nameOf(setting.type), value);
}

async function setSettingValues(updates: readonly { type: string; value: string }[]) {
  for (const { type, value } of updates) {
    rawValues.set(type, value);
    const definition = Object.values(SETTINGS).find((s) => s.type === type);
    setPreviewSetting(nameOf(type), definition?.parse(value) ?? value);
  }
}

async function update<T>(setting: SettingDefinition<T>, updater: (current: T) => T): Promise<T> {
  const next = setting.parse(setting.serialize(updater(current(setting))));
  await set(setting, next);
  return next;
}

async function getNotificationPreferences(): Promise<NotificationPreferences> {
  return parseNotificationPreferences(rawValues.get(NOTIFICATION_PREFERENCES_SETTING_TYPE) ?? '');
}

const methods = {
  get: async <T>(setting: SettingDefinition<T>) => current(setting),
  getRaw: async <T>(setting: SettingDefinition<T>) =>
    rawValues.get(setting.type) ?? setting.serialize(current(setting)),
  observe: <T>(setting: SettingDefinition<T>) =>
    new Observable<T>((observer) => {
      observer.next(current(setting));
      return subscribePreviewSettings(() => observer.next(current(setting)));
    }),
  set,
  setSettings: async (entries: readonly SettingWriteEntry[]) => setSettingValues(entries),
  update,
  setSettingValues,
  updateSettingValues: async (
    readUpdates: () =>
      | readonly { type: string; value: string }[]
      | Promise<readonly { type: string; value: string }[]>
  ) => setSettingValues(await readUpdates()),
  setStringSetting: async (type: string, value: string) => setSettingValues([{ type, value }]),
  resetToDefaults: async (settings: readonly SettingDefinition<never>[]) => {
    for (const setting of settings) {
      await set(setting, setting.defaultValue);
    }
  },
  getThemePreference: async () => readPreviewSettings().theme,
  getNavSlot: async (slot: 1 | 2 | 3) => readPreviewSettings()[`navSlot${slot}`],
  setNavSlot: async (slot: 1 | 2 | 3, value: string) => setPreviewSetting(`navSlot${slot}`, value),
  swapNavSlots: async (a: number, x: string, b: number, y: string) => {
    setPreviewSetting(`navSlot${a}`, x);
    setPreviewSetting(`navSlot${b}`, y);
  },
  getNotificationPreferences,
  updateNotificationPreferences: async (patch: Partial<NotificationPreferences>) => {
    const next = parseNotificationPreferences(
      JSON.stringify({ ...(await getNotificationPreferences()), ...patch })
    );
    rawValues.set(NOTIFICATION_PREFERENCES_SETTING_TYPE, JSON.stringify(next));
    return next;
  },
  getComebackState: async () => current(SETTINGS.comebackState),
  updateComebackState: (
    patchOrUpdater: Partial<ComebackState> | ((value: ComebackState) => ComebackState)
  ) =>
    update(SETTINGS.comebackState, (value) =>
      typeof patchOrUpdater === 'function' ? patchOrUpdater(value) : { ...value, ...patchOrUpdater }
    ),
  updateCoachCustomPersona: (patch: Partial<CustomCoachPersona>) =>
    update(SETTINGS.coachCustomPersona, (value) => ({ ...value, ...patch })),
  getCoachConversationContext: async () => readPreviewSettings().conversationContext,
  setCoachConversationContext: async (value: 'general' | 'exercise' | 'nutrition') =>
    setPreviewSetting('conversationContext', value),
  setCoachQuickSettings: async (settings: {
    thinkingLevel: ThinkingLevel;
    sendFoundationFoodsToLlm: boolean;
    nutritionLogHistoryDays: NutritionLogHistoryDays;
    workoutHistoryDays: WorkoutHistoryDays;
    useOcrBeforeAi?: boolean;
  }) => {
    setPreviewSetting('thinkingLevel', settings.thinkingLevel);
    setPreviewSetting('sendFoundationFoodsToLlm', settings.sendFoundationFoodsToLlm);
    setPreviewSetting('nutritionLogHistoryDays', settings.nutritionLogHistoryDays);
    setPreviewSetting('workoutHistoryDays', settings.workoutHistoryDays);
    if (settings.useOcrBeforeAi !== undefined) {
      setPreviewSetting('useOcrBeforeAi', settings.useOcrBeforeAi);
    }
  },
  getDumpLlmRequests: async () => rawValues.get(DUMP_LLM_REQUESTS_SETTING_TYPE) === 'true',
  setDumpLlmRequests: async (value: boolean) => {
    rawValues.set(DUMP_LLM_REQUESTS_SETTING_TYPE, value.toString());
  },
  getLastHomeWaterPromptAnsweredDay: async () => {
    const raw = rawValues.get(LAST_HOME_WATER_PROMPT_ANSWERED_DAY_SETTING_TYPE) ?? '';
    const parsed = Number.parseInt(raw, 10);
    return Number.isFinite(parsed) ? parsed : null;
  },
  setLastHomeWaterPromptAnsweredDay: async (dayStartMs: number) => {
    rawValues.set(LAST_HOME_WATER_PROMPT_ANSWERED_DAY_SETTING_TYPE, dayStartMs.toString());
  },
  getHomeActions: async () => JSON.stringify(readPreviewSettings().homeActions),
  setHomeActions: async (keys: readonly HomeActionKey[]) =>
    setPreviewSetting('homeActionsRaw', JSON.stringify(keys.slice(0, MAX_HOME_ACTIONS))),
  resetCycleSettings: async () => {
    for (const setting of [
      SETTINGS.cycleShowPredictions,
      SETTINGS.cycleShowFertility,
      SETTINGS.cycleNotificationStyle,
      SETTINGS.cycleQuickLog,
      SETTINGS.cyclePinSuggested,
      SETTINGS.cycleVariabilityHintDismissed,
    ]) {
      await set(setting as SettingDefinition<unknown>, setting.defaultValue);
    }
  },
  enableOnDeviceAi: async (engine: 'apple' | 'gguf') => {
    setPreviewSetting('useOnDeviceAi', true);
    await set(SETTINGS.onDeviceEngine, engine);
  },
  migrateRequireExportEncryptionDefault: async () => undefined,
  migrateApiKeysToEncrypted: async () => undefined,
};

const IGNORED_RUNTIME_PROPS = new Set(['then', 'prototype', '__esModule']);

// Legacy typed get/set methods use the same ephemeral state, never the real service.
// Unknown methods or missing setting keys fail loudly instead of returning silent no-ops.
export const SettingsService = new Proxy(methods, {
  get(target, property) {
    if (typeof property !== 'string' || IGNORED_RUNTIME_PROPS.has(property)) {
      return undefined;
    }

    if (property in target) {
      return Reflect.get(target, property);
    }

    if (/^(get|set)[A-Z]/.test(property)) {
      const key = property.slice(3).replace(/^./, (c) => c.toLowerCase());
      if (!(key in readPreviewSettings())) {
        throw new Error(
          `Unknown SettingsService.${property} called in Storybook preview (no "${key}" in settings state).`
        );
      }

      if (property.startsWith('get')) {
        return async () => (readPreviewSettings() as Record<string, unknown>)[key];
      }

      return async (value: unknown) => setPreviewSetting(key, value);
    }

    throw new Error(
      `Unknown SettingsService.${property} called in Storybook preview. Add it to .rnstorybook/fixtures/settingsService.ts.`
    );
  },
});

export default SettingsService;
