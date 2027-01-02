import fs from 'node:fs';
import path from 'node:path';

import type { SettingsScreenId } from '@/constants/settingsMenu';

const ROOT = path.resolve(__dirname, '../..');

const WRITE_PATTERNS = [
  /SettingsService\.set\(\s*SETTINGS\.(\w+)/g,
  /handleChange(?:\.bind\(null,|\()\s*'(\w+)'/g,
  /SettingsService\.set([A-Z]\w+)\(/g,
];

export const SCREENS = {
  'units-and-language': ['components/modals/BasicSettingsModal.tsx'],
  'appearance-and-home': [
    'components/modals/VisualSettingsModal.tsx',
    'components/settings/HomeSettingsSection.tsx',
    'components/settings/ProgressSettingsSection.tsx',
  ],
  'privacy-and-app-lock': ['components/modals/PrivacySettingsModal.tsx'],
  'workout-settings': ['components/modals/WorkoutSettingsModal.tsx'],
  'food-and-nutrition': [
    'components/modals/NutritionSettingsModal.tsx',
    'components/settings/FoodDiarySettingsSection.tsx',
  ],
  'health-sync': ['components/modals/HealthSettingsModal.tsx'],
  'ai-behavior': ['components/modals/AIBehaviorSettingsModal.tsx'],
  voice: [
    'components/modals/VoiceSettingsModal.tsx',
    'components/settings/VoiceAutoSendPicker.tsx',
    'components/settings/VoiceToolsSheet.tsx',
  ],
  'backups-and-data': ['components/modals/DataSettingsModal.tsx'],
} satisfies Partial<Record<SettingsScreenId, readonly string[]>>;

export type SettingsScreenKey = keyof typeof SCREENS;

export const readSource = (file: string) => fs.readFileSync(path.join(ROOT, file), 'utf8');

export function settingsWrittenBy(files: readonly string[]): string[] {
  const keys = files.flatMap((file) =>
    WRITE_PATTERNS.flatMap((pattern) =>
      [...readSource(file).matchAll(pattern)].map(([, key]) => key[0].toLowerCase() + key.slice(1))
    )
  );

  return [...new Set(keys)].sort();
}
