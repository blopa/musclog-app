import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(__dirname, '../..');

const WRITE_PATTERNS = [
  /SettingsService\.set\(\s*SETTINGS\.(\w+)/g,
  /handleChange(?:\.bind\(null,|\()\s*'(\w+)'/g,
  /SettingsService\.set([A-Z]\w+)\(/g,
];

const SCREENS = {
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

const PLACEMENT: Record<keyof typeof SCREENS, string[]> = {
  unitsAndLanguage: ['energyUnit', 'language', 'units'],
  appearanceAndHome: [
    'animatedLoggy',
    'chartTooltipPosition',
    'hapticFeedback',
    'homeActions',
    'homeBalanceScores',
    'homeHeatmapLayout',
    'homeHeatmaps',
    'homeSummaryCard',
    'navCenterAction',
    'showDailyMoodPrompt',
    'showDailySupplementPrompt',
    'showDailyWaterPrompt',
    'showDietBalance',
    'showHomeSteps',
    'showLoggy',
    'showTrainingBalance',
    'showWeightPrediction',
  ],
  privacy: ['anonymousBugReport'],
  workouts: [
    'autoStartRestTimer',
    'defaultRestSeconds',
    'progressionMode',
    'restAlertSound',
    'restGame',
    'restHapticStrength',
    'restHeadsUpSeconds',
    'restTimerHaptics',
    'workoutAutonomy',
  ],
  foodAndNutrition: [
    'aiMealCameraFlow',
    'allInOneCamera',
    'alwaysAllowFoodEditing',
    'disableMinimumCalories',
    'enableFastedDay',
    'foodDiaryCompact',
    'foodDiaryGrouping',
    'foodSearchSource',
    'includeFiberInCarbs',
    'intuitiveEatingMode',
    'nutritionDisplay',
    'showFoodWeightUnits',
    'useBfForCalculations',
  ],
  health: [
    'connectHealthData',
    'readHealthBodyMetrics',
    'readHealthData',
    'readHealthNutrition',
    'writeHealthBodyMetrics',
    'writeHealthData',
    'writeHealthNutrition',
    'writeHealthWorkouts',
  ],
  aiBehavior: [
    'aiImageQuality',
    'dailyNutritionInsights',
    'maxAiMemories',
    'nutritionLogHistoryDays',
    'promptLanguage',
    'sendFoundationFoodsToLlm',
    'thinkingLevel',
    'useOcrBeforeAi',
    'workoutHistoryDays',
    'workoutInsights',
  ],
  voice: ['speechEngine', 'speechLocalModel', 'voiceAutoSendSeconds', 'voiceCommandTools'],
  backupsAndData: ['advancedDataManagement', 'requireExportEncryption'],
};

const SCREEN_ORDER = [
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

const read = (file: string) => fs.readFileSync(path.join(ROOT, file), 'utf8');

function settingsWrittenBy(files: readonly string[]): string[] {
  const keys = files.flatMap((file) =>
    WRITE_PATTERNS.flatMap((pattern) =>
      [...read(file).matchAll(pattern)].map(([, key]) => key[0].toLowerCase() + key.slice(1))
    )
  );

  return [...new Set(keys)].sort();
}

describe('where each setting lives', () => {
  it.each(Object.keys(SCREENS) as (keyof typeof SCREENS)[])(
    'the %s screen holds its own settings (docs/DESIGN.md, Where a setting goes)',
    (screen) => {
      expect(settingsWrittenBy(SCREENS[screen])).toEqual([...PLACEMENT[screen]].sort());
    }
  );

  it('gives every setting one screen', () => {
    const keys = Object.values(PLACEMENT).flat();

    expect(keys.filter((key, index) => keys.indexOf(key) !== index)).toEqual([]);
  });

  it('keeps the groups and rows of the Settings screen in order', () => {
    const source = read('app/app/(tabs)/settings.tsx');
    const positions = SCREEN_ORDER.map((key) => source.indexOf(`t('${key}')`));

    expect(positions).not.toContain(-1);
    expect(positions).toEqual([...positions].sort((a, b) => a - b));
  });
});
