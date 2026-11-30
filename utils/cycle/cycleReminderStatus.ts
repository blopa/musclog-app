import type { TFunction } from 'i18next';

import type { CycleNotificationStyle } from '@/constants/settings';

import { cycleReminderContent } from './cycleReminderCopy';
import type { CycleReminderKind } from './cycleReminders';
import type { CycleTimeline } from './cycleTimeline';
import { addCalendarDays } from './dates';

export type DeliveryStatusInput = {
  permission: string;
  appEnabled: boolean;
  cycleEnabled: boolean;
};

export type CycleDeliveryState = 'web' | 'unknown' | 'noPermission' | 'switchedOff' | 'ok';

export function cycleDeliveryState(
  isWeb: boolean,
  status: DeliveryStatusInput | null
): CycleDeliveryState {
  if (isWeb) {
    return 'web';
  }

  if (!status) {
    return 'unknown';
  }

  if (status.permission !== 'granted') {
    return 'noPermission';
  }

  return status.appEnabled && status.cycleEnabled ? 'ok' : 'switchedOff';
}

export const isDeliveryBlocked = (state: CycleDeliveryState): boolean =>
  state === 'noPermission' || state === 'switchedOff';

export type ReminderStatusKind =
  Exclude<CycleDeliveryState, 'unknown' | 'ok'> | 'paused' | 'next' | 'none';

export function reminderStatusKind({
  delivery,
  paused,
  hasUpcoming,
}: {
  delivery: CycleDeliveryState;
  paused: boolean;
  hasUpcoming: boolean;
}): ReminderStatusKind {
  if (delivery === 'web' || isDeliveryBlocked(delivery)) {
    return delivery as Exclude<CycleDeliveryState, 'unknown' | 'ok'>;
  }

  if (paused) {
    return 'paused';
  }

  return hasUpcoming ? 'next' : 'none';
}

export function cycleReminderPreviews({
  enabledKinds,
  timeline,
  now,
  style,
  t,
  locale,
}: {
  enabledKinds: readonly CycleReminderKind[];
  timeline: Pick<CycleTimeline, 'prediction' | 'fertileEstimate'> | null | undefined;
  now: number;
  style: CycleNotificationStyle;
  t: TFunction;
  locale: string;
}): { title: string; body: string }[] {
  const kinds = enabledKinds.length > 0 ? enabledKinds : (['period-start'] as const);
  const periodRange = {
    from: timeline?.prediction.earliest ?? addCalendarDays(now, 12),
    to: timeline?.prediction.latest ?? addCalendarDays(now, 15),
  };
  const fertileRange = {
    from: timeline?.fertileEstimate?.start ?? addCalendarDays(now, 10),
    to: timeline?.fertileEstimate?.end ?? addCalendarDays(now, 16),
  };
  const contents = kinds.map((kind) =>
    cycleReminderContent(
      { kind, range: kind === 'fertile-window' ? fertileRange : periodRange },
      style,
      t,
      locale
    )
  );
  return [
    ...new Map(contents.map((content) => [`${content.title}|${content.body}`, content])).values(),
  ];
}
