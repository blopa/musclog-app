import { isSuppressed, type NotificationPreferences } from '@/utils/notificationPolicy';

export const YEAR_REVIEW_NOTIFICATION_HOUR = 18;
const DECEMBER = 11;
const NOVEMBER = 10;

export interface YearReviewNotificationInput {
  dismissedYear: number | null;
  hasSessions: boolean;
  backOff?: boolean;
}

export interface PlannedYearReview {
  date: Date;
  year: number;
}

export function planYearReviewNotification(
  now: Date,
  prefs: NotificationPreferences,
  input: YearReviewNotificationInput
): PlannedYearReview | null {
  const month = now.getMonth();
  if (month !== NOVEMBER && month !== DECEMBER) {
    return null;
  }

  const year = now.getFullYear();
  const date = new Date(year, DECEMBER, 1, YEAR_REVIEW_NOTIFICATION_HOUR, 0, 0, 0);
  if (date.getTime() <= now.getTime()) {
    return null;
  }

  if (input.dismissedYear === year || !input.hasSessions || input.backOff) {
    return null;
  }

  if (isSuppressed(date, prefs)) {
    return null;
  }

  return { date, year };
}
