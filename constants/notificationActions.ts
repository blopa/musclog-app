export const NOTIFICATION_CHANNELS = {
  default: 'default',
  cycle: 'cycle',
  activeWorkout: 'workout-active',
  restTimer: 'rest-timer',
  restTimerQuiet: 'rest-timer-quiet',
  workoutReminders: 'workout-reminders',
} as const;

export const NOTIFICATION_CATEGORIES = {
  restTimer: 'rest-timer',
  workoutReminder: 'workout-reminder',
  cycleReminder: 'cycle-reminder',
  cyclePill: 'cycle-pill',
} as const;

export const NOTIFICATION_ACTIONS = {
  restAddTime: 'rest-add-time',
  restNextSet: 'rest-next-set',
  reminderSnooze: 'reminder-snooze',
  cycleSnooze: 'cycle-snooze',
  pillDone: 'pill-done',
  pillLater: 'pill-later',
  pillSkip: 'pill-skip',
} as const;

export const CYCLE_NOTIFICATION_TYPE = 'menstrual-cycle';
export const CYCLE_SNOOZE_NOTIFICATION_TYPE = 'menstrual-cycle-snooze';

export const REST_TIMER_NOTIFICATION_ID = 'rest-timer-notification';
export const REST_TIMER_HEADS_UP_NOTIFICATION_ID = 'rest-timer-heads-up-notification';
export const WORK_TIMER_NOTIFICATION_ID = 'work-timer-notification';
export const REST_TIMER_REPEAT_NOTIFICATION_ID = 'rest-timer-repeat-notification';
export const UNFINISHED_WORKOUT_NOTIFICATION_ID = 'unfinished-workout-notification';
export const GOAL_AT_RISK_NOTIFICATION_TYPE = 'goal-at-risk';
export const COMEBACK_WELCOME_NOTIFICATION_TYPE = 'comeback-welcome';
export const YEAR_REVIEW_NOTIFICATION_TYPE = 'year-review';
export const FRESH_START_NOTIFICATION_TYPE = 'fresh-start';
