import { celebrationHaptic, recordHaptic } from '@/utils/feedbackHaptics';

export const JUST_FINISHED_WINDOW_MS = 15 * 60 * 1000;

export function playWorkoutSummaryHaptic({
  personalRecords,
  completedAt,
  now = Date.now(),
}: {
  personalRecords: number;
  completedAt: number | null | undefined;
  now?: number;
}): void {
  if (completedAt == null || now - completedAt > JUST_FINISHED_WINDOW_MS) {
    return;
  }

  if (personalRecords > 0) {
    recordHaptic();
    return;
  }

  celebrationHaptic();
}
