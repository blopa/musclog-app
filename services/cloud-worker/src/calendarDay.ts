const MINUTE_MS = 60_000;

export function offsetMinutesAt(timeZone: string, instant: number): number {
  const name = new Intl.DateTimeFormat('en-US', { timeZone, timeZoneName: 'longOffset' })
    .formatToParts(instant)
    .find((part) => part.type === 'timeZoneName')?.value;
  const match = /^GMT([+-])(\d{2}):(\d{2})/.exec(name ?? '');

  return match ? (match[1] === '-' ? -1 : 1) * (Number(match[2]) * 60 + Number(match[3])) : 0;
}

export function dayAt(timeZone: string, instant: number): string {
  const shifted = instant + offsetMinutesAt(timeZone, instant) * MINUTE_MS;
  return new Date(shifted).toISOString().slice(0, 10);
}

export function timeAt(timeZone: string, instant: number): string {
  const shifted = instant + offsetMinutesAt(timeZone, instant) * MINUTE_MS;
  return new Date(shifted).toISOString().slice(11, 16);
}

export function instantAt(timeZone: string, day: string, time: string): number {
  const asUtc = Date.parse(`${day}T${time}:00Z`);
  const guess = asUtc - offsetMinutesAt(timeZone, asUtc) * MINUTE_MS;
  return asUtc - offsetMinutesAt(timeZone, guess) * MINUTE_MS;
}
