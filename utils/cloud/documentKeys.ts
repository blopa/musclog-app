export const DOCUMENT_KINDS = [
  'profile',
  'goals',
  'food',
  'meal',
  'exercise',
  'template',
  'plan',
  'diary_day',
  'workout',
  'body_month',
  'review_year',
  'kitchen',
  'notes_month',
  'chat_day',
] as const;
export type DocumentKind = (typeof DOCUMENT_KINDS)[number];

export interface DocumentPlace {
  kind: DocumentKind;
  key: string;
}

export const DIARY_DAY = 'diary_day';
export const BODY_MONTH = 'body_month';
export const WORKOUT = 'workout';
export const FOODS = 'food';
export const EXERCISES = 'exercise';
export const GOALS = 'goals';
export const PROFILE = 'profile';
export const ONLY_KEY = 'all';

export const FOOD_BUCKETS = 32;
const SMALL_BUCKETS = 8;

const DOCUMENT_KEY = /^[A-Za-z0-9:_-]{1,80}$/;
export const isDocumentKey = (key: string): boolean => DOCUMENT_KEY.test(key);

const MINUTE_MS = 60_000;

export function dayAtOffset(instant: number, offsetMinutes: number): string {
  return new Date(instant + offsetMinutes * MINUTE_MS).toISOString().slice(0, 10);
}

export const monthOfDay = (day: string): string => day.slice(0, 7);
export const yearOfDay = (day: string): string => day.slice(0, 4);

export function hashOf(text: string): number {
  let hash = 0x811c9dc5;

  for (let index = 0; index < text.length; index += 1) {
    hash = Math.imul(hash ^ text.charCodeAt(index), 0x01000193);
  }

  return hash >>> 0;
}

export const bucketOf = (id: string, buckets: number): string =>
  String(hashOf(id) % buckets).padStart(2, '0');

export const foodBucket = (foodId: string): string => bucketOf(foodId, FOOD_BUCKETS);
export const smallBucket = (id: string): string => bucketOf(id, SMALL_BUCKETS);
