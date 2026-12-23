import { Observable } from 'rxjs';

import { type SettingDefinition, SETTINGS } from '@/constants/settingDefinitions';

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

async function setSettingValues(updates: { type: string; value: string }[]) {
  for (const { type, value } of updates) {
    rawValues.set(type, value);
    const definition = Object.values(SETTINGS).find((s) => s.type === type);
    setPreviewSetting(nameOf(type), definition?.parse(value) ?? value);
  }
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
  setSettingValues,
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
};
// Legacy typed get/set methods use the same ephemeral state, never the real service.
// Unknown named operations are preview no-ops (not forwarded to native or backend).
export const SettingsService = new Proxy(methods, {
  get(target, property) {
    if (typeof property !== 'string') {
      return undefined;
    }

    if (property in target) {
      return Reflect.get(target, property);
    }

    const key = property.slice(3).replace(/^./, (c) => c.toLowerCase());
    if (property.startsWith('get')) {
      return async () => (readPreviewSettings() as Record<string, unknown>)[key];
    }

    if (property.startsWith('set')) {
      return async (value: unknown) => setPreviewSetting(key, value);
    }

    return async () => undefined;
  },
});
