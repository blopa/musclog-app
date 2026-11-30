import type { MuscleGroupFamily } from '@/database/models/muscleGroupFamily';

export function suggestionsBelongOnTab(
  tab: 'all' | MuscleGroupFamily,
  currentFamily: MuscleGroupFamily | null
): boolean {
  return tab === 'all' || (currentFamily != null && tab === currentFamily);
}
