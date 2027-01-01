import {
  readSource,
  SCREEN_ORDER,
  SCREENS,
  SETTINGS_SCREEN_SOURCE,
  type SettingsScreenKey,
  settingsWrittenBy,
} from './settingsScreens';

const PLACEMENT: Record<SettingsScreenKey, string[]> = {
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

  it('keeps the groups and rows of the Settings screen in order', () => {
    const source = readSource(SETTINGS_SCREEN_SOURCE);
    const positions = SCREEN_ORDER.map((key) => source.indexOf(`t('${key}')`));

    expect(positions).not.toContain(-1);
    expect(positions).toEqual([...positions].sort((a, b) => a - b));
  });
});
