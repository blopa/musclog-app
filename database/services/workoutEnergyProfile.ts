import { UserMetricService } from '@/database/services/UserMetricService';
import { UserService } from '@/database/services/UserService';
import type { WorkoutEnergyProfile } from '@/utils/workoutKcalEstimate';

const FALLBACK_HEIGHT_CM = 175;

export async function loadWorkoutEnergyProfile(): Promise<WorkoutEnergyProfile | null> {
  const [user, weightKg, heightCm] = await Promise.all([
    UserService.getCurrentUser(),
    UserMetricService.getLatestWeightKg(),
    UserMetricService.getLatestHeightCm(),
  ]);

  if (!user || !(weightKg != null && weightKg > 0)) {
    return null;
  }

  const resolvedHeightCm = heightCm ?? FALLBACK_HEIGHT_CM;
  return resolvedHeightCm > 0
    ? { weightKg, heightCm: resolvedHeightCm, gender: user.gender || 'other' }
    : null;
}
