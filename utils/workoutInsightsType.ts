export type WorkoutInsightsType = 'none' | 'algorithm' | 'ai';

export const DEFAULT_WORKOUT_INSIGHTS_TYPE: WorkoutInsightsType = 'none';

export function parseWorkoutInsightsType(stored: string | undefined | null): WorkoutInsightsType {
  const v = stored ?? '';
  if (v === 'none' || v === 'algorithm' || v === 'ai') {
    return v;
  }

  return 'none';
}
