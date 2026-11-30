import type { FitnessGoal, Gender, LiftingExperience, WeightGoal } from '@/database/models';

export type FitnessDetails = {
  dob?: string;
  units: 'imperial' | 'metric';
  weight: string;
  height: string;
  fatPercentage?: number;
  weightGoal: WeightGoal;
  fitnessGoal: FitnessGoal;
  activityLevel: number;
  gender: Gender;
  experience: LiftingExperience;
};
