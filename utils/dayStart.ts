import { createListeners } from '@/utils/createListeners';

const DAY_START_STEP_MINUTES = 30;
const MAX_DAY_START_MINUTES = 12 * 60;

export const DAY_START_CHOICES: readonly number[] = Array.from(
  { length: MAX_DAY_START_MINUTES / DAY_START_STEP_MINUTES + 1 },
  (_, index) => index * DAY_START_STEP_MINUTES
);

export function parseDayStartMinutes(raw: string | number | null | undefined): number {
  const minutes = Number(raw);
  return DAY_START_CHOICES.includes(minutes) ? minutes : 0;
}

let currentDayStartMinutes = 0;
const { subscribe, notify } = createListeners();

export const subscribeToDayStart = subscribe;

export function getDayStartMinutes(): number {
  return currentDayStartMinutes;
}

export function setDayStartMinutes(minutes: number): void {
  const next = parseDayStartMinutes(minutes);
  if (next !== currentDayStartMinutes) {
    currentDayStartMinutes = next;
    notify();
  }
}
