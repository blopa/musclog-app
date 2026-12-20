import { differenceInCalendarDays } from 'date-fns';

import { COMEBACK_OFFER_MIN_GAP_DAYS } from '@/utils/comeback/lapse';
import { addCalendarDays } from '@/utils/cycle/dates';
import { isSuppressed, type NotificationPreferences } from '@/utils/notificationPolicy';

export const COMEBACK_WELCOME_HOUR = 18;

export type ComebackReminderContext = {
  lastActivityAt: number | null;
  comebackActive: boolean;
  comebackPaused?: boolean;
  now: number;
};

export function shouldBackOffReminders(context: ComebackReminderContext): boolean {
  if (context.comebackPaused) {
    return true;
  }

  if (context.comebackActive || context.lastActivityAt === null) {
    return false;
  }

  return (
    differenceInCalendarDays(context.now, context.lastActivityAt) >= COMEBACK_OFFER_MIN_GAP_DAYS
  );
}

export function planWelcomeBackNudge(
  context: ComebackReminderContext,
  prefs: NotificationPreferences
): Date | null {
  if (
    context.comebackActive ||
    context.lastActivityAt === null ||
    prefs.accountability === 'flexible'
  ) {
    return null;
  }

  const day = new Date(addCalendarDays(context.lastActivityAt, COMEBACK_OFFER_MIN_GAP_DAYS));
  const fire = new Date(day.getFullYear(), day.getMonth(), day.getDate(), COMEBACK_WELCOME_HOUR);

  return fire.getTime() > context.now && !isSuppressed(fire, prefs) ? fire : null;
}
