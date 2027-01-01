import type MaterialIcons from '@react-native-vector-icons/material-icons/static';
import type { ComponentProps } from 'react';

type ScreenShape = {
  id: string;
  opens: 'sheet' | 'route';
  icon: ComponentProps<typeof MaterialIcons>['name'];
  titleKey: string;
  subtitleKey: string;
};

type GroupShape = { id: string; titleKey: string; screens: readonly ScreenShape[] };

export const SETTINGS_MENU = [
  {
    id: 'general',
    titleKey: 'settings.groups.general',
    screens: [
      {
        id: 'units-and-language',
        opens: 'sheet',
        icon: 'language',
        titleKey: 'settings.basicSettings.title',
        subtitleKey: 'settings.basicSettings.subtitle',
      },
      {
        id: 'appearance-and-home',
        opens: 'sheet',
        icon: 'palette',
        titleKey: 'settings.visualSettings.title',
        subtitleKey: 'settings.visualSettings.subtitle',
      },
      {
        id: 'notifications',
        opens: 'sheet',
        icon: 'notifications',
        titleKey: 'settings.notificationsSettings.title',
        subtitleKey: 'settings.notificationsSettings.subtitle',
      },
      {
        id: 'privacy-and-app-lock',
        opens: 'sheet',
        icon: 'lock',
        titleKey: 'settings.privacySettings.title',
        subtitleKey: 'settings.privacySettings.subtitle',
      },
    ],
  },
  {
    id: 'training',
    titleKey: 'settings.groups.training',
    screens: [
      {
        id: 'workout-settings',
        opens: 'sheet',
        icon: 'fitness-center',
        titleKey: 'settings.workoutSettings.title',
        subtitleKey: 'settings.workoutSettings.subtitle',
      },
      {
        id: 'devices',
        opens: 'route',
        icon: 'bluetooth',
        titleKey: 'devices.title',
        subtitleKey: 'devices.settingsRow.addSensor',
      },
      {
        id: 'comeback-plan',
        opens: 'route',
        icon: 'trending-up',
        titleKey: 'comeback.settings.title',
        subtitleKey: 'comeback.settings.subtitle',
      },
      {
        id: 'your-year',
        opens: 'route',
        icon: 'insights',
        titleKey: 'yearInReview.settingsRow.title',
        subtitleKey: 'yearInReview.settingsRow.subtitle',
      },
    ],
  },
  {
    id: 'nutritionHealth',
    titleKey: 'settings.groups.nutritionHealth',
    screens: [
      {
        id: 'food-and-nutrition',
        opens: 'sheet',
        icon: 'restaurant',
        titleKey: 'settings.nutritionSettings.title',
        subtitleKey: 'settings.nutritionSettings.subtitle',
      },
      {
        id: 'health-sync',
        opens: 'sheet',
        icon: 'favorite',
        titleKey: 'settings.basicSettings.healthSync.appAndroid',
        subtitleKey: 'settings.basicSettings.healthDataSubtitle',
      },
      {
        id: 'cycle-settings',
        opens: 'sheet',
        icon: 'calendar-month',
        titleKey: 'cycle.settings.title',
        subtitleKey: 'cycle.settings.subtitle',
      },
    ],
  },
  {
    id: 'ai',
    titleKey: 'settings.groups.ai',
    screens: [
      {
        id: 'ai-providers',
        opens: 'sheet',
        icon: 'smart-toy',
        titleKey: 'settings.aiSettings.title',
        subtitleKey: 'settings.aiSettings.subtitle',
      },
      {
        id: 'ai-behavior',
        opens: 'sheet',
        icon: 'psychology',
        titleKey: 'settings.aiBehavior.title',
        subtitleKey: 'settings.aiBehavior.subtitle',
      },
      {
        id: 'voice',
        opens: 'sheet',
        icon: 'mic',
        titleKey: 'speechRecognition.settings.title',
        subtitleKey: 'speechRecognition.settings.subtitle',
      },
    ],
  },
  {
    id: 'data',
    titleKey: 'settings.groups.data',
    screens: [
      {
        id: 'musclog-cloud',
        opens: 'sheet',
        icon: 'cloud-queue',
        titleKey: 'cloud.title',
        subtitleKey: 'cloud.intro.headline',
      },
      {
        id: 'backups-and-data',
        opens: 'sheet',
        icon: 'sd-storage',
        titleKey: 'settings.advancedSettings.title',
        subtitleKey: 'settings.advancedSettings.subtitle',
      },
    ],
  },
] as const satisfies readonly GroupShape[];

export type SettingsGroupId = (typeof SETTINGS_MENU)[number]['id'];

export type SettingsMenuScreen = (typeof SETTINGS_MENU)[number]['screens'][number];

export type SettingsScreenId = SettingsMenuScreen['id'];

export type SettingsSheetId = Extract<SettingsMenuScreen, { opens: 'sheet' }>['id'];

export type SettingsRouteId = Extract<SettingsMenuScreen, { opens: 'route' }>['id'];

export const SETTINGS_SCREENS: readonly SettingsMenuScreen[] = SETTINGS_MENU.flatMap(
  (group): readonly SettingsMenuScreen[] => group.screens
);
