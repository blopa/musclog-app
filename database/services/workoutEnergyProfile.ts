import { UserMetricService } from '@/database/services/UserMetricService';
import { UserService } from '@/database/services/UserService';
import { calculationProfile } from '@/utils/calculationProfile';
import { trainingRules } from '@/utils/rules/training';
import type { WorkoutEnergyProfile } from '@/utils/workoutKcalEstimate';

export async function loadWorkoutEnergyProfile(): Promise<WorkoutEnergyProfile | null> {
  const [user, weightKg, heightCm] = await Promise.all([
    UserService.getCurrentUser(),
    UserMetricService.getLatestWeightKg(),
    UserMetricService.getLatestHeightCm(),
  ]);

  if (!(weightKg != null && weightKg > 0)) {
    return null;
  }

  const resolvedHeightCm = heightCm ?? trainingRules.assumedProfile.heightCm;
  return resolvedHeightCm > 0
    ? { weightKg, heightCm: resolvedHeightCm, gender: calculationProfile(user).gender }
    : null;
}
