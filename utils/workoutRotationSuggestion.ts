import { localDayKeyPlusCalendarDays } from '@/utils/calendarDate';

export const ROTATION_LOOKBACK_DAYS = 42;

export function rotationLookbackStart(todayStartMs: number): number {
  return localDayKeyPlusCalendarDays(todayStartMs, -ROTATION_LOOKBACK_DAYS);
}

export type RotationLog = { templateId?: string | null; completedAt?: number | null };

export type RotationSuggestion = {
  templateId: string;
  lastCompletedAt: number;
};

export function pickRotationSuggestion(
  logs: RotationLog[],
  templateIds: ReadonlySet<string>,
  todayStartMs: number
): RotationSuggestion | null {
  const since = rotationLookbackStart(todayStartMs);
  const latest = new Map<string, number>();
  for (const log of logs) {
    if (!log.templateId || log.completedAt == null || !templateIds.has(log.templateId)) {
      continue;
    }

    if (log.completedAt < since) {
      continue;
    }

    if (log.completedAt >= todayStartMs) {
      return null;
    }

    latest.set(log.templateId, Math.max(latest.get(log.templateId) ?? 0, log.completedAt));
  }

  let best: RotationSuggestion | null = null;
  for (const [templateId, lastCompletedAt] of latest) {
    if (!best || lastCompletedAt < best.lastCompletedAt) {
      best = { templateId, lastCompletedAt };
    }
  }

  return best;
}
