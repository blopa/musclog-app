import { Q } from '@nozbe/watermelondb';

import { SETTINGS } from '@/constants/settingDefinitions';
import { THEME_SETTING_TYPE, type ThemeOption } from '@/constants/settings';
import { database } from '@/database/database-instance';
import type Setting from '@/database/models/Setting';
import { SettingsService } from '@/database/services/SettingsService';

export type AppearanceSettings = {
  preference: ThemeOption;
  plated: boolean | null;
  background: boolean | null;
};

function appearanceUpdates({ preference, plated, background }: AppearanceSettings) {
  const { themePlated, themeBackground } = SETTINGS;
  return [
    { type: THEME_SETTING_TYPE, value: preference },
    { type: themePlated.type, value: themePlated.serialize(plated) },
    { type: themeBackground.type, value: themeBackground.serialize(background) },
  ];
}

export function setAppearance(appearance: AppearanceSettings): Promise<void> {
  return SettingsService.setSettingValues(appearanceUpdates(appearance));
}

export function setInitialAppearance(appearance: AppearanceSettings | ThemeOption): Promise<void> {
  return SettingsService.updateSettingValues(async () => {
    const stored = await database
      .get<Setting>('settings')
      .query(Q.where('type', THEME_SETTING_TYPE), Q.where('deleted_at', Q.eq(null)))
      .fetchCount();
    if (stored > 0) {
      return [];
    }

    return typeof appearance === 'string'
      ? [{ type: THEME_SETTING_TYPE, value: appearance }]
      : appearanceUpdates(appearance);
  });
}
