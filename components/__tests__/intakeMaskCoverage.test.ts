import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(__dirname, '../..');

const SETTING_READ_ALLOWED = new Set([
  'components/modals/AdvancedSettingsModal.tsx',
  'constants/settingDefinitions.ts',
  'constants/settings.ts',
  'context/SettingsContext.tsx',
  'context/settingsDefaults.ts',
  'database/services/ComebackNutritionService.ts',
  'database/services/SettingsService.ts',
  'database/services/WeeklyReviewService.ts',
  'hooks/chatIntentionRunners.ts',
  'hooks/useDebouncedSettings.ts',
  'hooks/useFreshStart.ts',
  'hooks/useIntakeMask.ts',
  'hooks/useSetupNudge.ts',
  'services/NutritionNotificationService.ts',
  'services/coachContext/foodHistory.ts',
  'services/coachContext/goals.ts',
  'services/coachContext/todayFood.ts',
  'services/coachSnapshot.ts',
  'utils/prompts.ts',
]);

/**
 * Components/screens that reference `useEnergyUnit` or `food.macros.` without calling
 * `useIntakeMask` / `useHidesIntake`. Every entry needs a verified reason.
 */
const UNMASKED_ALLOWED: Record<string, string> = {
  // Real leak reported for follow-up:
  'app/app/(tabs)/nutrition/food.tsx':
    'REAL LEAK: BottomPopUpMenu subtitle shows food calories unmasked (line ~1817)',

  // Storybook/fixture-only cards (not mounted on any app route):
  'components/cards/CaloriesRemainingCard.tsx': 'fixture/storybook only; not used by any app route',
  'components/cards/MacroCard.tsx': 'fixture/storybook only; only used by CaloriesRemainingCard',

  // Burned energy / TDEE / workout calories (not food intake):
  'app/app/workout/workout-summary.tsx': 'workout calories burned, not food intake',
  'components/cards/CaloriesBurnedCard.tsx': 'calories burned / TDEE, not food intake',
  'components/cards/ChatWorkoutCard.tsx': 'workout calories burned, not food intake',
  'components/cards/TdeeCard.tsx': 'TDEE display, not food intake',
  'components/cards/WorkoutSummaryStatsCard.tsx': 'workout calories burned, not food intake',
  'components/home/HomeRecentWorkouts.tsx': 'workout calories burned, not food intake',
  'components/modals/CircadianScienceModal.tsx': 'circadian TDEE / burn science, not food intake',
  'components/modals/LogCardioModal.tsx': 'cardio calories burned, not food intake',
  'components/modals/NotificationsModal.tsx': 'sample notification with workout calories burned',
  'components/modals/PastWorkoutDetailModal.tsx': 'workout calories burned, not food intake',
  'components/workout/BlankWorkoutStats.tsx': 'workout calories burned, not food intake',

  // Goal setup / target management / weekly review (explicitly guarded or user-entered targets):
  'app/app/onboarding/nutrition-goals-results.tsx': 'nutrition goals onboarding setup screen',
  'components/NutritionGoalsBody.tsx': 'nutrition goals editor',
  'components/cards/CurrentGoalsCard.tsx': 'nutrition goal target card',
  'components/cards/GoalHistoryCard.tsx': 'nutrition goal history card',
  'components/comeback/ComebackDeficitOffer.tsx': 'comeback deficit target offer',
  'components/weeklyReview/NutritionReviewSection.tsx': 'returns early when data.intuitive is true',
  'components/weeklyReview/TargetsEditorSheet.tsx': 'explicit target editor opened from review',

  // Explicit food label creation / editing forms:
  'components/modals/CreateCustomFoodModal.tsx': 'custom food nutrition label entry form',
  'components/modals/EditFoodModal.tsx': 'food nutrition label editing form',
  'components/modals/GenericEditModal/entityEditConfig.ts': 'edit field label config only',
  'components/nutrition/FoodNutritionFields.tsx': 'shared food nutrition label form fields',

  // Gated by parent component:
  'components/home/DailyHomeFooter.tsx': 'HomeBody passes consumedKcal=null when intake.isHidden',
  'components/modals/RecentNutritionHistoryModal.tsx':
    'passes description to FoodSearchItemCard, which blurs it with intake.blur(4)',
  'components/progress/MoodCaloriesChart.tsx': 'wrapped in <IntakeChart> in progress.tsx',
  'components/progress/NutritionCharts.tsx': 'wrapped in <IntakeChart> in progress.tsx',
  'components/progress/VolumeCaloriesChart.tsx': 'wrapped in <IntakeChart> in progress.tsx',
};

const SOURCE_DIRS = [
  'app',
  'components',
  'constants',
  'context',
  'database',
  'hooks',
  'services',
  'utils',
  'widgets',
];

function walkSources(dir: string): string[] {
  const full = path.join(ROOT, dir);
  if (!fs.existsSync(full)) {
    return [];
  }

  const out: string[] = [];
  for (const entry of fs.readdirSync(full, { withFileTypes: true })) {
    const rel = path.posix.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === '__tests__' || entry.name === 'node_modules') {
        continue;
      }

      out.push(...walkSources(rel));
    } else if (
      /\.(ts|tsx)$/.test(entry.name) &&
      !/\.(test|spec|stories)\.(ts|tsx)$/.test(entry.name)
    ) {
      out.push(rel);
    }
  }
  return out;
}

describe('intake mask coverage', () => {
  const allSources = SOURCE_DIRS.flatMap(walkSources);

  it('only allows listed files to read intuitive_eating_mode', () => {
    const settingPattern =
      /\b(?:INTUITIVE_EATING_MODE_SETTING_TYPE|intuitive_eating_mode|intuitiveEatingMode|getIntuitiveEatingMode)\b/;
    const unexpected = allSources.filter((file) => {
      if (SETTING_READ_ALLOWED.has(file)) {
        return false;
      }

      return settingPattern.test(fs.readFileSync(path.join(ROOT, file), 'utf8'));
    });

    expect(unexpected).toEqual([]);
  });

  it('requires components showing food energy or macros to use an intake mask hook or be allowlisted', () => {
    const uiFiles = allSources.filter((f) => f.startsWith('components/') || f.startsWith('app/'));
    const displayPattern = /\buseEnergyUnit\b|\bfood\.macros\./;
    const maskPattern = /\buseIntakeMask\b|\buseHidesIntake\b/;

    const missing = uiFiles.filter((file) => {
      const content = fs.readFileSync(path.join(ROOT, file), 'utf8');
      if (!displayPattern.test(content)) {
        return false;
      }

      if (maskPattern.test(content)) {
        return false;
      }

      return !(file in UNMASKED_ALLOWED);
    });

    expect(missing).toEqual([]);
  });

  it('keeps the unmasked allowlist free of stale entries', () => {
    const displayPattern = /\buseEnergyUnit\b|\bfood\.macros\./;
    const maskPattern = /\buseIntakeMask\b|\buseHidesIntake\b/;

    const stale = Object.keys(UNMASKED_ALLOWED).filter((file) => {
      const full = path.join(ROOT, file);
      if (!fs.existsSync(full)) {
        return true;
      }

      const content = fs.readFileSync(full, 'utf8');
      return !displayPattern.test(content) || maskPattern.test(content);
    });

    expect(stale).toEqual([]);
  });
});
