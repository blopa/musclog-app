import type { FitnessGoal } from '@/database/models';
import type { ComebackAnswers } from '@/utils/comeback/comebackState';
import {
  calculateMacros,
  calculateNutritionPlan,
  fiberFromCalories,
  getMinCalories,
  type NutritionCalculatorInput,
} from '@/utils/nutritionCalculator';

export const COMEBACK_DEFICIT_PLENTY_KCAL = 500;
export const COMEBACK_DEFICIT_GENTLE_KCAL = 300;
export const COMEBACK_DEFICIT_OFFER_WEEK = 2;

export type ComebackNutritionProfile = Pick<
  NutritionCalculatorInput,
  | 'gender'
  | 'weightKg'
  | 'heightCm'
  | 'age'
  | 'activityLevel'
  | 'liftingExperience'
  | 'fitnessGoal'
  | 'bodyFatPercent'
> & { goalWeightKg?: number };

export type ComebackNutritionStage = 'maintenance' | 'deficitOffer';

export type ComebackNutritionTargets = {
  stage: ComebackNutritionStage;
  maintenanceCalories: number;
  totalCalories: number;
  deficitCalories: number;
  protein: number;
  carbs: number;
  fats: number;
  fiber: number;
  proteinLimited: boolean;
};

export function comebackDeficitKcal(answers: ComebackAnswers): number {
  return answers.energy === 'plenty' ? COMEBACK_DEFICIT_PLENTY_KCAL : COMEBACK_DEFICIT_GENTLE_KCAL;
}

export function wantsComebackDeficit(answers: ComebackAnswers): boolean {
  return answers.nutritionGoal === 'loseSlowly';
}

export function nutritionStage(answers: ComebackAnswers, week: number): ComebackNutritionStage {
  return wantsComebackDeficit(answers) && week >= COMEBACK_DEFICIT_OFFER_WEEK
    ? 'deficitOffer'
    : 'maintenance';
}

export function comebackChangesTargets(answers: ComebackAnswers): boolean {
  return answers.nutritionGoal !== 'keep';
}

function fitnessGoalFor(answers: ComebackAnswers, profile: ComebackNutritionProfile): FitnessGoal {
  if (answers.nutritionGoal === 'rebuild') {
    return 'hypertrophy';
  }

  return profile.fitnessGoal === 'weight_loss' && !wantsComebackDeficit(answers)
    ? 'general'
    : profile.fitnessGoal;
}

export function computeComebackTargets(
  profile: ComebackNutritionProfile,
  answers: ComebackAnswers,
  { applyDeficit }: { applyDeficit: boolean }
): ComebackNutritionTargets | null {
  if (!comebackChangesTargets(answers)) {
    return null;
  }

  const fitnessGoal = fitnessGoalFor(answers, profile);
  const plan = calculateNutritionPlan({
    ...profile,
    fitnessGoal,
    weightGoal: 'maintain',
  });

  let totalCalories = plan.targetCalories;
  if (applyDeficit && wantsComebackDeficit(answers)) {
    const floor = getMinCalories(profile.gender, plan.bmr);
    totalCalories = Math.min(
      plan.targetCalories,
      Math.max(floor, plan.targetCalories - comebackDeficitKcal(answers))
    );
  }

  const inDeficit = totalCalories < plan.targetCalories;
  const macros = calculateMacros(totalCalories, fitnessGoal, {
    weightKg: profile.weightKg,
    bodyFatPercent: profile.bodyFatPercent,
    heightCm: profile.heightCm,
    goalWeightKg: profile.goalWeightKg,
    weightGoal: inDeficit ? 'lose' : 'maintain',
  });

  return {
    stage: inDeficit ? 'deficitOffer' : 'maintenance',
    maintenanceCalories: plan.targetCalories,
    totalCalories,
    deficitCalories: plan.targetCalories - totalCalories,
    protein: macros.protein,
    carbs: macros.carbs,
    fats: macros.fats,
    fiber: fiberFromCalories(totalCalories),
    proteinLimited: macros.proteinLimited === true,
  };
}
