import type { LastActivity } from '@/database/repositories/ActivityRepository';

export const SETUP_NUDGE_TRIGGERS = ['food', 'workout'] as const;

export type SetupNudgeTrigger = (typeof SETUP_NUDGE_TRIGGERS)[number];

type Activity = Pick<LastActivity, 'lastFoodAt' | 'lastWorkoutAt'>;

const isTrigger = (value: string): value is SetupNudgeTrigger =>
  SETUP_NUDGE_TRIGGERS.some((trigger) => trigger === value);

export function parseDismissedSetupNudges(raw: string): SetupNudgeTrigger[] {
  return raw.split(',').filter(isTrigger);
}

export function serializeDismissedSetupNudges(triggers: readonly SetupNudgeTrigger[]): string {
  return triggers.join(',');
}

export function trackedSetupNudges(activity: Activity): SetupNudgeTrigger[] {
  const at: Record<SetupNudgeTrigger, number | null> = {
    food: activity.lastFoodAt,
    workout: activity.lastWorkoutAt,
  };

  return SETUP_NUDGE_TRIGGERS.filter((trigger) => at[trigger] !== null);
}

export function pickSetupNudge(
  triggers: readonly SetupNudgeTrigger[],
  activity: Activity,
  dismissed: readonly SetupNudgeTrigger[]
): SetupNudgeTrigger | null {
  const tracked = trackedSetupNudges(activity);

  return (
    triggers.find((trigger) => tracked.includes(trigger) && !dismissed.includes(trigger)) ?? null
  );
}
