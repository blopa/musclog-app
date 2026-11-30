import { PERIOD_REMINDER_LEAD_DAYS } from '@/constants/cycle';

import type { CycleTimeline } from './cycleTimeline';
import { addCalendarDays } from './dates';
import type { CyclePeriodInput, CycleReminderPreferences, PillSchedule } from './types';

export type CycleReminderKind =
  | 'period-start'
  | 'period-due'
  | 'period-late'
  | 'fertile-window'
  | 'daily-log'
  | 'end-check'
  | 'backup'
  | 'pill';

export const CYCLE_REMINDER_KINDS: readonly CycleReminderKind[] = [
  'period-start',
  'period-due',
  'period-late',
  'fertile-window',
  'pill',
  'daily-log',
  'end-check',
  'backup',
];

export function isCycleReminderKind(value: string): value is CycleReminderKind {
  return (CYCLE_REMINDER_KINDS as readonly string[]).includes(value);
}

export const CYCLE_REMINDER_BASIS: Record<CycleReminderKind, 'estimate' | 'routine'> = {
  'period-start': 'estimate',
  'period-due': 'estimate',
  'period-late': 'estimate',
  'fertile-window': 'estimate',
  pill: 'routine',
  'daily-log': 'routine',
  'end-check': 'routine',
  backup: 'routine',
};

export const PAUSE_EXEMPT: ReadonlySet<CycleReminderKind> = new Set(['pill']);

export interface CycleReminder {
  kind: CycleReminderKind;
  date: Date;
  repeatsDaily?: boolean;
  range?: { from: number; to: number };
  renewalDue?: boolean;
}

export const DEFAULT_CYCLE_REMINDERS: CycleReminderPreferences = {
  hour: 9,
  minute: 0,
  leadDays: PERIOD_REMINDER_LEAD_DAYS,
  period: true,
  fertility: true,
  daily: false,
  endCheck: false,
};

export const PILL_HORIZON_DAYS = 28;

export const DEFAULT_PILL_SCHEDULE: Omit<PillSchedule, 'packStart'> = {
  enabled: true,
  hour: 21,
  minute: 0,
  activeDays: 21,
  breakDays: 7,
};

function isReminderEnabled(
  kind: CycleReminderKind,
  prefs: CycleReminderPreferences,
  backupDays: number
): boolean {
  switch (kind) {
    case 'period-start':
      return prefs.period;
    case 'period-due':
      return prefs.due === true;
    case 'period-late':
      return prefs.late === true;
    case 'fertile-window':
      return prefs.fertility;
    case 'daily-log':
      return prefs.daily;
    case 'end-check':
      return prefs.endCheck;
    case 'pill':
      return prefs.pill?.enabled === true;
    case 'backup':
      return backupDays > 0;
  }
}

export function isPaused(prefs: CycleReminderPreferences, nowMs: number): boolean {
  const pause = prefs.pause;

  return pause != null && (pause.until == null || pause.until > nowMs);
}

export function isPillDay(schedule: PillSchedule, day: number): boolean {
  if (schedule.breakDays === 0) {
    return day >= schedule.packStart;
  }

  const length = schedule.activeDays + schedule.breakDays;
  const offset = Math.round((day - schedule.packStart) / 86_400_000);
  if (offset < 0) {
    return false;
  }

  return offset % length < schedule.activeDays;
}

export function planCycleReminders(
  timeline: CycleTimeline | null,
  nowMs: number,
  options: {
    preferences?: CycleReminderPreferences;
    activePeriod?: CyclePeriodInput | null;
    backupDays?: number;
    lastBackup?: number | null;
  } = {}
): CycleReminder[] {
  const prefs = { ...DEFAULT_CYCLE_REMINDERS, ...options.preferences };
  const enabled = (kind: CycleReminderKind) =>
    isReminderEnabled(kind, prefs, options.backupDays ?? 0);
  const atTime = (ms: number, hour = prefs.hour, minute = prefs.minute) => {
    const date = new Date(ms);
    date.setHours(hour, minute, 0, 0);
    return date;
  };

  const nextAt = (hour: number, minute: number) =>
    atTime(nowMs, hour, minute).getTime() > nowMs
      ? atTime(nowMs, hour, minute)
      : atTime(addCalendarDays(nowMs, 1), hour, minute);

  const reminders: CycleReminder[] = [];
  const prediction = timeline?.prediction;
  if (
    prediction &&
    (prediction.state === 'upcoming' || prediction.state === 'window') &&
    prediction.earliest != null &&
    prediction.latest != null
  ) {
    const range = { from: prediction.earliest, to: prediction.latest };
    if (enabled('period-start')) {
      reminders.push({
        kind: 'period-start',
        date: atTime(addCalendarDays(prediction.earliest, -prefs.leadDays)),
        range,
      });
    }

    if (enabled('period-due') && prediction.mostLikely != null) {
      reminders.push({ kind: 'period-due', date: atTime(prediction.mostLikely), range });
    }

    if (enabled('period-late')) {
      reminders.push({
        kind: 'period-late',
        date: atTime(addCalendarDays(prediction.latest, 1)),
        range,
      });
    }

    if (enabled('fertile-window') && timeline?.fertileEstimate) {
      reminders.push({
        kind: 'fertile-window',
        date: atTime(timeline.fertileEstimate.start),
        range: { from: timeline.fertileEstimate.start, to: timeline.fertileEstimate.end },
      });
    }
  }

  if (enabled('daily-log')) {
    reminders.push({
      kind: 'daily-log',
      date: nextAt(prefs.hour, prefs.minute),
      repeatsDaily: true,
    });
  }

  if (enabled('end-check') && options.activePeriod && options.activePeriod.endDate == null) {
    const check = atTime(addCalendarDays(options.activePeriod.startDate, 7));
    reminders.push({
      kind: 'end-check',
      date: check.getTime() > nowMs ? check : nextAt(prefs.hour, prefs.minute),
    });
  }

  if (enabled('backup')) {
    const due = atTime(
      addCalendarDays(options.lastBackup ?? nowMs, options.lastBackup ? options.backupDays! : 0)
    );
    reminders.push({
      kind: 'backup',
      date: due.getTime() > nowMs ? due : nextAt(prefs.hour, prefs.minute),
    });
  }

  const pill = prefs.pill;
  if (pill && enabled('pill')) {
    if (pill.breakDays === 0 && pill.packStart <= nowMs) {
      reminders.push({ kind: 'pill', date: nextAt(pill.hour, pill.minute), repeatsDaily: true });
    } else {
      const oneShots: CycleReminder[] = [];
      for (let i = 0; i <= PILL_HORIZON_DAYS; i++) {
        const day = addCalendarDays(new Date(nowMs).setHours(0, 0, 0, 0), i);
        if (isPillDay(pill, day)) {
          oneShots.push({ kind: 'pill', date: atTime(day, pill.hour, pill.minute) });
        }
      }

      const last = oneShots[oneShots.length - 1];
      if (last) {
        last.renewalDue = true;
      }

      reminders.push(...oneShots);
    }
  }

  const paused = isPaused(prefs, nowMs);
  const pauseEnd = prefs.pause?.until ?? Number.POSITIVE_INFINITY;

  return reminders.filter((r) => {
    if (r.date.getTime() <= nowMs) {
      return false;
    }

    if (!paused || PAUSE_EXEMPT.has(r.kind)) {
      return true;
    }

    return !r.repeatsDaily && r.date.getTime() > pauseEnd;
  });
}

export function nextReminder(reminders: CycleReminder[]): CycleReminder | null {
  return reminders.reduce<CycleReminder | null>(
    (soonest, r) => (!soonest || r.date.getTime() < soonest.date.getTime() ? r : soonest),
    null
  );
}

export const PILL_LATER_MINUTES = 30;
export const CYCLE_SNOOZE_MINUTES = 60;

export type PillAnswer = 'taken' | 'skipped';

export function isSnoozeStillValid(
  kind: CycleReminderKind,
  state: {
    timeline: CycleTimeline | null;
    preferences?: CycleReminderPreferences;
    backupDays?: number;
    nowMs: number;
  }
): boolean {
  const prefs = { ...DEFAULT_CYCLE_REMINDERS, ...state.preferences };
  if (!isReminderEnabled(kind, prefs, state.backupDays ?? 0)) {
    return false;
  }

  if (isPaused(prefs, state.nowMs) && !PAUSE_EXEMPT.has(kind)) {
    return false;
  }

  if (CYCLE_REMINDER_BASIS[kind] === 'routine') {
    return true;
  }

  const predictionState = state.timeline?.prediction.state;
  if (
    predictionState !== 'upcoming' &&
    predictionState !== 'window' &&
    predictionState !== 'late'
  ) {
    return false;
  }

  return true;
}
