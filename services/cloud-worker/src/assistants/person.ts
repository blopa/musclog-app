import type { DocumentPlace } from '../../../../utils/cloud/documentKeys';
import type { DocumentRows } from '../../../../utils/cloud/documentRows';
import { dayAt } from '../calendarDay';
import type { DocumentStore } from '../documentStore';
import type { AssistantScope } from './assistants';
import { ToolError } from './toolError';

const DAY_MS = 86_400_000;
const OLDEST_DAY_BACK = 366;

export interface Person {
  timeZone: string;
  documents: Pick<DocumentStore, 'read' | 'saveTogether' | 'readWorkouts'>;
  now: () => number;
  scopes: readonly AssistantScope[];
}

export const todayOf = ({ timeZone, now }: Person): string => dayAt(timeZone, now());

export const daysAfter = (day: string, days: number): string =>
  new Date(Date.parse(day) + days * DAY_MS).toISOString().slice(0, 10);

export const daysBetween = (from: string, to: string): string[] =>
  Array.from({ length: Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS) + 1 }, (_, index) =>
    daysAfter(from, index)
  );

export function requireRecentDay(person: Person, day: string, daysAhead: number): string {
  const today = todayOf(person);

  if (day > daysAfter(today, daysAhead) || day < daysAfter(today, -OLDEST_DAY_BACK)) {
    throw new ToolError(`${day} is not possible here. Today is ${today}: check the date.`);
  }

  return day;
}

export async function readNamed<Name extends string>(
  { documents }: Person,
  wanted: Partial<Record<Name, DocumentPlace>>
): Promise<(name: Name) => DocumentRows> {
  const names = Object.keys(wanted) as Name[];
  const found = await documents.read(names.map((name) => wanted[name] as DocumentPlace));

  return (name) => found[names.indexOf(name)] ?? {};
}
