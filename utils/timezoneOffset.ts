export function offsetMinutesToTimezone(offsetMinutes: number): string {
  const sign = offsetMinutes < 0 ? '-' : '+';
  const abs = Math.abs(Math.trunc(offsetMinutes));
  const hh = String(Math.floor(abs / 60)).padStart(2, '0');
  const mm = String(abs % 60).padStart(2, '0');
  return `${sign}${hh}:${mm}`;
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
