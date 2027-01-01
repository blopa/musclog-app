import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(__dirname, '../..');

const WRITE_PATTERNS = [
  /SettingsService\.set\(\s*SETTINGS\.(\w+)/g,
  /handleChange(?:\.bind\(null,|\()\s*'(\w+)'/g,
  /SettingsService\.set([A-Z]\w+)\(/g,
];

export const SETTINGS_SCREEN_SOURCE = 'app/app/(tabs)/settings.tsx';

export const SCREENS = {
  unitsAndLanguage: ['components/modals/BasicSettingsModal.tsx'],
  appearanceAndHome: [
    'components/modals/VisualSettingsModal.tsx',
    'components/settings/HomeSettingsSection.tsx',
    'components/settings/ProgressSettingsSection.tsx',
  ],
  privacy: ['components/modals/PrivacySettingsModal.tsx'],
  workouts: ['components/modals/WorkoutSettingsModal.tsx'],
  foodAndNutrition: [
    'components/modals/NutritionSettingsModal.tsx',
    'components/settings/FoodDiarySettingsSection.tsx',
  ],
  health: ['components/modals/HealthSettingsModal.tsx'],
  aiBehavior: ['components/modals/AIBehaviorSettingsModal.tsx'],
  voice: [
    'components/modals/VoiceSettingsModal.tsx',
    'components/settings/VoiceAutoSendPicker.tsx',
    'components/settings/VoiceToolsSheet.tsx',
  ],
  backupsAndData: ['components/modals/DataSettingsModal.tsx'],
} as const;

export type SettingsScreenKey = keyof typeof SCREENS;

export const SCREEN_ORDER = [
  'settings.groups.general',
  'settings.basicSettings.title',
  'settings.visualSettings.title',
  'settings.notificationsSettings.title',
  'settings.privacySettings.title',
  'settings.groups.training',
  'settings.workoutSettings.title',
  'devices.title',
  'comeback.settings.title',
  'yearInReview.settingsRow.title',
  'settings.groups.nutritionHealth',
  'settings.nutritionSettings.title',
  'settings.basicSettings.healthSync.appAndroid',
  'cycle.settings.title',
  'settings.groups.ai',
  'settings.aiSettings.title',
  'settings.aiBehavior.title',
  'speechRecognition.settings.title',
  'settings.groups.data',
  'cloud.title',
  'settings.advancedSettings.title',
  'settings.groups.about',
];

export const readSource = (file: string) => fs.readFileSync(path.join(ROOT, file), 'utf8');

export function settingsWrittenBy(files: readonly string[]): string[] {
  const keys = files.flatMap((file) =>
    WRITE_PATTERNS.flatMap((pattern) =>
      [...readSource(file).matchAll(pattern)].map(([, key]) => key[0].toLowerCase() + key.slice(1))
    )
  );

  return [...new Set(keys)].sort();
}
