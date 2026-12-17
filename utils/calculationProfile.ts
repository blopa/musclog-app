import type { FitnessGoal, Gender, LiftingExperience } from '@/database/models/User';
import { ageForCalculations } from '@/utils/ageGate';
import { trainingRules } from '@/utils/rules/training';

export type ActivityLevel = 1 | 2 | 3 | 4 | 5;

export type CalculationProfileSource = {
  gender?: Gender | null;
  dateOfBirth?: number | null;
  activityLevel?: number | null;
  liftingExperience?: LiftingExperience | null;
  fitnessGoal?: FitnessGoal | null;
};

export type CalculationProfile = {
  gender: Gender;
  age: number;
  activityLevel: ActivityLevel;
  liftingExperience: LiftingExperience;
  fitnessGoal: FitnessGoal;
};

function toActivityLevel(value: number | null | undefined): ActivityLevel {
  const level = Math.round(value ?? 0);

  return level >= 1 && level <= 5
    ? (level as ActivityLevel)
    : trainingRules.assumedProfile.activityLevel;
}

export function calculationProfile(
  user: CalculationProfileSource | null | undefined
): CalculationProfile {
  const assumed = trainingRules.assumedProfile;

  return {
    gender: user?.gender || assumed.gender,
    age: ageForCalculations(user?.dateOfBirth),
    activityLevel: toActivityLevel(user?.activityLevel),
    liftingExperience: user?.liftingExperience || assumed.liftingExperience,
    fitnessGoal: user?.fitnessGoal || assumed.fitnessGoal,
  };
}
