import { format, type Locale } from 'date-fns';
import type { TFunction } from 'i18next';
import { formatAppInteger } from 'platework/src/utils/formatAppNumber';

import { formatMonthDay } from './formatDateLabels';

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;
const RELATIVE_CUTOFF_DAYS = 7;

type FormatRelativeTimeOptions = {
  t: TFunction;
  locale: string;
  dateFnsLocale: Locale;
  now?: number;
};

/**
 * Compact "just now" / "5m ago" / "2h ago" / "3d ago" for the first week, then an absolute short
 * date. A week-old "168h ago" tells the user nothing, and date-fns' `formatDistanceToNow`
 * ("about 2 hours ago") is too long for a clamped card.
 *
 * `Intl.RelativeTimeFormat` is deliberately not used: it isn't part of Hermes' Android `Intl`
 * shim, and its narrow style renders at wildly different widths per locale.
 *
 * The numeric part goes through `formatAppInteger` and is interpolated as a pre-formatted
 * string, never a raw number (see `platework/src/utils/formatAppNumber`).
 */
export function formatRelativeTime(
  timestamp: number,
  { t, locale, dateFnsLocale, now = Date.now() }: FormatRelativeTimeOptions
): string {
  const diff = Math.max(0, now - timestamp);

  if (diff < MINUTE_MS) {
    return t('common.relativeTime.now');
  }

  if (diff < HOUR_MS) {
    const value = formatAppInteger(locale, Math.floor(diff / MINUTE_MS));
    return t('common.relativeTime.minutes', { value });
  }

  if (diff < DAY_MS) {
    const value = formatAppInteger(locale, Math.floor(diff / HOUR_MS));
    return t('common.relativeTime.hours', { value });
  }

  const days = Math.floor(diff / DAY_MS);
  if (days < RELATIVE_CUTOFF_DAYS) {
    const value = formatAppInteger(locale, days);
    return t('common.relativeTime.days', { value });
  }

  const sameYear = new Date(timestamp).getFullYear() === new Date(now).getFullYear();
  return sameYear
    ? formatMonthDay(timestamp, dateFnsLocale)
    : format(timestamp, 'PP', { locale: dateFnsLocale });
}
