import i18n from '@/lang/lang';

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

export function offsetMinutesToTimezone(offsetMinutes: number): string {
  const sign = offsetMinutes < 0 ? '-' : '+';
  const abs = Math.abs(Math.trunc(offsetMinutes));
  const hh = String(Math.floor(abs / 60)).padStart(2, '0');
  const mm = String(abs % 60).padStart(2, '0');
  return `${sign}${hh}:${mm}`;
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

export function isTimezoneOffset(value: string): boolean {
  return /^[+-]\d{2}:\d{2}$/.test(value);
}

export function parseTimezoneOffsetMinutes(value: string): number | null {
  if (!isTimezoneOffset(value)) {
    return null;
  }

  const sign = value[0] === '-' ? -1 : 1;
  const hours = parseInt(value.slice(1, 3), 10);
  const minutes = parseInt(value.slice(4, 6), 10);
  return sign * (hours * 60 + minutes);
}

export function normalizeTimezoneToOffset(value: string, atDate: Date): string {
  if (!value || isTimezoneOffset(value)) {
    return value;
  }

  return ianaZoneToTimezoneAt(value, atDate) ?? value;
}
