import { SETTINGS } from '@/constants/settingDefinitions';
import type { EatingPhase } from '@/database/models';
import { NutritionGoalService } from '@/database/services/NutritionGoalService';
import { NutritionTargetService } from '@/database/services/NutritionTargetService';
import { SettingsService } from '@/database/services/SettingsService';
import { UserMetricService } from '@/database/services/UserMetricService';
import { UserService } from '@/database/services/UserService';
import { calculationProfile } from '@/utils/calculationProfile';
import { localDayStartMs } from '@/utils/calendarDate';
import {
  type ComebackNutritionProfile,
  type ComebackNutritionTargets,
  computeComebackTargets,
  wantsComebackDeficit,
} from '@/utils/comeback/comebackNutrition';
import type { ComebackAnswers, ComebackTrackingDepth } from '@/utils/comeback/comebackState';
import {
  binaryToSelectedMacros,
  NUTRITION_DISPLAY_ALL,
  NUTRITION_DISPLAY_PROTEIN_ONLY,
} from '@/utils/nutritionDisplay';
import { getCurrentTimezone } from '@/utils/timezone';
import { storedHeightToCm, storedWeightToKg } from '@/utils/unitConversion';

type TargetNumbers = Pick<
  ComebackNutritionTargets,
  'totalCalories' | 'protein' | 'carbs' | 'fats' | 'fiber'
>;

export type ComebackNutritionResult =
  | { status: 'applied'; before: TargetNumbers | null; after: ComebackNutritionTargets }
  | { status: 'unchanged' }
  | { status: 'noProfile' }
  | { status: 'changedSince' };

export class ComebackNutritionService {
  static async loadProfile(): Promise<ComebackNutritionProfile | null> {
    const [user, weight, height, bodyFat, useBodyFat, goal] = await Promise.all([
      UserService.getCurrentUser(),
      UserMetricService.getLatest('weight'),
      UserMetricService.getLatest('height'),
      UserMetricService.getLatest('body_fat'),
      SettingsService.get(SETTINGS.useBfForCalculations),
      NutritionGoalService.getCurrent(),
    ]);
    if (!weight || !height) {
      return null;
    }

    const [weightValue, heightValue, bodyFatValue] = await Promise.all([
      weight.getDecrypted(),
      height.getDecrypted(),
      bodyFat && useBodyFat ? bodyFat.getDecrypted() : null,
    ]);
    const targetWeightKg = goal?.targetWeight ? goal.targetWeight : undefined;

    const profile = calculationProfile(user);

    return {
      gender: profile.gender,
      weightKg: storedWeightToKg(weightValue.value, weightValue.unit),
      heightCm: storedHeightToCm(heightValue.value, heightValue.unit),
      age: profile.age,
      activityLevel: profile.activityLevel,
      liftingExperience: profile.liftingExperience,
      fitnessGoal: profile.fitnessGoal,
      bodyFatPercent: bodyFatValue?.value,
      goalWeightKg: targetWeightKg,
    };
  }

  static async latestWeight(): Promise<{ weightKg: number; date: number } | null> {
    const metric = await UserMetricService.getLatest('weight');
    if (!metric) {
      return null;
    }

    const value = await metric.getDecrypted();

    return { weightKg: storedWeightToKg(value.value, value.unit), date: metric.date };
  }

  static async logTodayWeight(weightKg: number): Promise<void> {
    await UserMetricService.createMetric({
      type: 'weight',
      value: weightKg,
      unit: 'kg',
      date: localDayStartMs(new Date()),
      timezone: getCurrentTimezone(),
    });
  }

  static async preview(
    answers: ComebackAnswers,
    options: { applyDeficit: boolean }
  ): Promise<ComebackNutritionTargets | null> {
    const profile = await this.loadProfile();

    return profile ? computeComebackTargets(profile, answers, options) : null;
  }

  static async apply(
    answers: ComebackAnswers,
    { applyDeficit }: { applyDeficit: boolean }
  ): Promise<ComebackNutritionResult> {
    const profile = await this.loadProfile();
    if (!profile) {
      return { status: 'noProfile' };
    }

    const after = computeComebackTargets(profile, answers, { applyDeficit });
    if (!after) {
      return { status: 'unchanged' };
    }

    const goal = await NutritionGoalService.getCurrent();
    let before: TargetNumbers | null = null;
    if (goal) {
      const resolved = await NutritionTargetService.resolve(goal);
      before = {
        totalCalories: resolved.totalCalories,
        protein: resolved.protein,
        carbs: resolved.carbs,
        fats: resolved.fats,
        fiber: resolved.fiber,
      };
      if (applyDeficit) {
        const state = await SettingsService.get(SETTINGS.comebackState);
        const applied = state.appliedTargets;
        if (applied && Math.round(resolved.totalCalories) !== Math.round(applied.totalCalories)) {
          return { status: 'changedSince' };
        }
      }
    }

    const targets = {
      totalCalories: after.totalCalories,
      protein: after.protein,
      carbs: after.carbs,
      fats: after.fats,
      fiber: after.fiber,
      eatingPhase: (after.deficitCalories > 0 ? 'cut' : 'maintain') as EatingPhase,
    };
    if (goal) {
      await NutritionGoalService.updateGoal(goal.id, { ...targets, targetMode: 'weekly' });
    } else {
      await NutritionGoalService.saveGoals({ ...targets, targetMode: 'weekly' });
    }

    await SettingsService.updateComebackState({
      appliedTargets: { totalCalories: after.totalCalories, at: localDayStartMs(new Date()) },
    });

    return { status: 'applied', before, after };
  }

  static wantsDeficit(answers: ComebackAnswers): boolean {
    return wantsComebackDeficit(answers);
  }

  static async setTrackingDepth(depth: ComebackTrackingDepth): Promise<void> {
    if (depth === 'mealsOnly') {
      await SettingsService.set(SETTINGS.intuitiveEatingMode, true);

      return;
    }

    await SettingsService.set(SETTINGS.intuitiveEatingMode, false);
    await SettingsService.set(
      SETTINGS.nutritionDisplay,
      depth === 'caloriesProtein' ? NUTRITION_DISPLAY_PROTEIN_ONLY : NUTRITION_DISPLAY_ALL
    );
  }

  static async currentTrackingDepth(): Promise<ComebackTrackingDepth> {
    const [intuitive, display] = await Promise.all([
      SettingsService.get(SETTINGS.intuitiveEatingMode),
      SettingsService.get(SETTINGS.nutritionDisplay),
    ]);
    if (intuitive) {
      return 'mealsOnly';
    }

    const shown = binaryToSelectedMacros(display);

    return shown.length === 1 && shown[0] === 'protein' ? 'caloriesProtein' : 'full';
  }
}
