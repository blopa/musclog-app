import { SCREENS, type SettingsScreenKey, settingsWrittenBy } from './settingsScreens';

const PLACEMENT: Record<SettingsScreenKey, string[]> = {
  'units-and-language': ['energyUnit', 'language', 'units'],
  'appearance-and-home': [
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
  'privacy-and-app-lock': ['anonymousBugReport'],
  'workout-settings': [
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
  'food-and-nutrition': [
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
  'health-sync': [
    'connectHealthData',
    'readHealthBodyMetrics',
    'readHealthData',
    'readHealthNutrition',
    'writeHealthBodyMetrics',
    'writeHealthData',
    'writeHealthNutrition',
    'writeHealthWorkouts',
  ],
  'ai-behavior': [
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
  'backups-and-data': ['advancedDataManagement', 'requireExportEncryption'],
};

describe('where each setting lives', () => {
  it.each(Object.keys(SCREENS) as SettingsScreenKey[])(
    'the %s screen holds its own settings (docs/DESIGN.md, Where a setting goes)',
    (screen) => {
      expect(settingsWrittenBy(SCREENS[screen])).toEqual([...PLACEMENT[screen]].sort());
    }
  );

  it('gives every setting one screen', () => {
    const keys = Object.values(PLACEMENT).flat();

    expect(keys.filter((key, index) => keys.indexOf(key) !== index)).toEqual([]);
  });
});
