import { SETTINGS, type SettingDefinition } from '@/constants/settingDefinitions';

export type SettingValues = { [K in keyof typeof SETTINGS]?: (typeof SETTINGS)[K]['defaultValue'] };

export function settingsGetMock(values: SettingValues = {}) {
  return jest.fn(async <T>(setting: SettingDefinition<T>): Promise<T> => {
    const key = (Object.keys(SETTINGS) as (keyof typeof SETTINGS)[]).find(
      (name) => SETTINGS[name].type === setting.type
    );
    return key && key in values ? (values[key] as T) : setting.defaultValue;
  });
}
