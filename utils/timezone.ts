import i18n from '@/lang/lang';
import { isTimezoneOffset, offsetMinutesToTimezone } from '@/utils/timezoneOffset';

export function getCurrentTimezone(): string {
  return offsetMinutesToTimezone(-new Date().getTimezoneOffset());
}

export function getTimezoneAt(date: Date | number): string {
  const d = typeof date === 'number' ? new Date(date) : date;
  return offsetMinutesToTimezone(-d.getTimezoneOffset());
}

export function viewerTimeZoneKey(): string {
  return `${Intl.DateTimeFormat().resolvedOptions().timeZone}|${new Date().getTimezoneOffset()}`;
}

export function ianaZoneToTimezoneAt(ianaZone: string, date: Date): string | undefined {
  try {
    const locale = i18n.resolvedLanguage ?? i18n.language;
    const parts = new Intl.DateTimeFormat(locale, {
      timeZone: ianaZone,
      hourCycle: 'h23',
      // These parts are parsed below, so keep their digits machine-readable in every locale.
      numberingSystem: 'latn',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }).formatToParts(date);

    const map: Record<string, string> = {};
    for (const part of parts) {
      map[part.type] = part.value;
    }

    const asUtc = Date.UTC(
      Number(map.year),
      Number(map.month) - 1,
      Number(map.day),
      Number(map.hour),
      Number(map.minute),
      Number(map.second)
    );

    if (Number.isNaN(asUtc)) {
      return undefined;
    }

    return offsetMinutesToTimezone(Math.round((asUtc - date.getTime()) / 60000));
  } catch {
    return undefined;
  }
}

export function normalizeTimezoneToOffset(value: string, atDate: Date): string {
  if (!value || isTimezoneOffset(value)) {
    return value;
  }

  return ianaZoneToTimezoneAt(value, atDate) ?? value;
}
