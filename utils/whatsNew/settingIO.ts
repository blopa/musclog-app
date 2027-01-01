import { changeThemeAnimated } from 'platework/src/transition/themeTransition';
import { Appearance } from 'react-native';

import { SETTINGS } from '@/constants/settingDefinitions';
import { SettingsService } from '@/database/services/SettingsService';
import { NutritionNotificationService } from '@/services/NutritionNotificationService';
import { setTrackingFocus } from '@/services/trackingFocus';
import { defaultBackgroundFor, defaultPlatedFor } from '@/theme.registry';
import { resolveThemeId } from '@/utils/themeSelection';

import {
  isWhatsNewSettingValue,
  type WhatsNewSetting,
  type WhatsNewSettingValues,
} from './catalog';

type SettingIO = {
  [K in WhatsNewSetting]: {
    read: () => Promise<WhatsNewSettingValues[K]>;
    write: (value: WhatsNewSettingValues[K]) => Promise<void>;
  };
};
export const WHATS_NEW_SETTING_IO: SettingIO = {
  workoutView: {
    read: () => SettingsService.get(SETTINGS.workoutView),
    write: (v) => SettingsService.set(SETTINGS.workoutView, v),
  },
  workoutAutonomy: {
    read: () => SettingsService.get(SETTINGS.workoutAutonomy),
    write: (v) => SettingsService.set(SETTINGS.workoutAutonomy, v),
  },
  progressionMode: {
    read: () => SettingsService.get(SETTINGS.progressionMode),
    write: (v) => SettingsService.set(SETTINGS.progressionMode, v),
  },
  autoStartRestTimer: {
    read: () => SettingsService.get(SETTINGS.autoStartRestTimer),
    write: (v) => SettingsService.set(SETTINGS.autoStartRestTimer, v),
  },
  restTimerHaptics: {
    read: () => SettingsService.get(SETTINGS.restTimerHaptics),
    write: (v) => SettingsService.set(SETTINGS.restTimerHaptics, v),
  },
  showLoggy: {
    read: () => SettingsService.get(SETTINGS.showLoggy),
    write: (v) => SettingsService.set(SETTINGS.showLoggy, v),
  },
  animatedLoggy: {
    read: () => SettingsService.get(SETTINGS.animatedLoggy),
    write: (v) => SettingsService.set(SETTINGS.animatedLoggy, v),
  },
  allInOneCamera: {
    read: () => SettingsService.get(SETTINGS.allInOneCamera),
    write: (v) => SettingsService.set(SETTINGS.allInOneCamera, v),
  },
  aiMealCameraFlow: {
    read: () => SettingsService.get(SETTINGS.aiMealCameraFlow),
    write: (v) => SettingsService.set(SETTINGS.aiMealCameraFlow, v),
  },
  navCenterAction: {
    read: async () => {
      const value = await SettingsService.get(SETTINGS.navCenterAction);

      return value === 'auto' ? 'camera' : value;
    },
    write: (v) => SettingsService.set(SETTINGS.navCenterAction, v),
  },
  trackingFocus: {
    read: () => SettingsService.get(SETTINGS.trackingFocus),
    write: (v) => setTrackingFocus(v),
  },
  themePlated: {
    read: async () => {
      const stored = await SettingsService.get(SETTINGS.themePlated);
      if (stored !== null) {
        return stored;
      }

      const preference = await SettingsService.getThemePreference();
      return defaultPlatedFor(resolveThemeId(preference, Appearance.getColorScheme()));
    },
    write: (v) => changeThemeAnimated(() => SettingsService.set(SETTINGS.themePlated, v)),
  },
  themeBackground: {
    read: async () => {
      const stored = await SettingsService.get(SETTINGS.themeBackground);
      if (stored !== null) {
        return stored;
      }

      const preference = await SettingsService.getThemePreference();
      return defaultBackgroundFor(resolveThemeId(preference, Appearance.getColorScheme()));
    },
    write: (v) => changeThemeAnimated(() => SettingsService.set(SETTINGS.themeBackground, v)),
  },
  reviewWeekday: {
    read: () => SettingsService.get(SETTINGS.reviewWeekday),
    write: async (value) => {
      const previous = await SettingsService.get(SETTINGS.reviewWeekday);
      await SettingsService.set(SETTINGS.reviewWeekday, value);
      try {
        await NutritionNotificationService.scheduleWeeklyReviewNotification();
      } catch (error) {
        await SettingsService.set(SETTINGS.reviewWeekday, previous);
        await NutritionNotificationService.scheduleWeeklyReviewNotification().catch(
          () => undefined
        );
        throw error;
      }
    },
  },
};

export async function writeWhatsNewSetting<K extends WhatsNewSetting>(
  setting: K,
  value: unknown
): Promise<void> {
  if (!isWhatsNewSettingValue(setting, value)) {
    throw new Error(`Invalid value for ${setting}`);
  }

  await (WHATS_NEW_SETTING_IO[setting] as SettingIO[K]).write(value);
}
