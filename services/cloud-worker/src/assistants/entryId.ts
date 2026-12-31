export type EntryPlace =
  { type: 'food'; day: string; id: string } | { type: 'weight'; month: string; id: string };

const ENTRY = /^(food|weight):([\d-]{7,10}):([\x21-\x7e]{1,160})$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const MONTH = /^\d{4}-\d{2}$/;

export const foodEntryId = (day: string, id: string): string => `food:${day}:${id}`;
export const weightEntryId = (month: string, id: string): string => `weight:${month}:${id}`;

export function readEntryId(text: string): EntryPlace | null {
  const [, type, when = '', id = ''] = ENTRY.exec(text) ?? [];

  if (type === 'food' && DAY.test(when)) {
    return { type, day: when, id };
  }

  return type === 'weight' && MONTH.test(when) ? { type, month: when, id } : null;
}
