import { parseDateText } from './parseDate';
import type { ImportedSession, WorkoutImportSource } from './types';

export function buildImportKey(
  source: WorkoutImportSource,
  rawStart: string,
  workoutName: string
): string {
  const name = collapseSpaces(workoutName);
  return `${source}:${hash64Hex(`${canonicalStart(rawStart)}\u001f${name}`)}`;
}

export function createImportKeyNumbering(): (base: string) => string {
  const counts = new Map<string, number>();
  return (base) => {
    const count = (counts.get(base) ?? 0) + 1;
    counts.set(base, count);
    return count === 1 ? base : `${base}-${count}`;
  };
}

export const CARDIO_KEY_INFIX = '#cardio';

export function cardioImportKey(sessionKey: string, index: number): string {
  return `${sessionKey}${CARDIO_KEY_INFIX}${index}`;
}

export function sessionImportKeys(session: ImportedSession): string[] {
  return [
    session.importKey,
    ...session.cardio.map((_, index) => cardioImportKey(session.importKey, index)),
  ];
}

export function expectedSessionKeys(session: ImportedSession): string[] {
  const cardioKeys = session.cardio.map((_, index) => cardioImportKey(session.importKey, index));
  return session.exercises.length > 0 ? [session.importKey, ...cardioKeys] : cardioKeys;
}

export function isSessionPresent(session: ImportedSession, keys: ReadonlySet<string>): boolean {
  const expected = expectedSessionKeys(session);
  return expected.length > 0 && expected.every((key) => keys.has(key));
}

function canonicalStart(raw: string): string {
  const parsed = parseDateText(raw);
  if (!parsed) {
    return `raw:${collapseSpaces(raw)}`;
  }

  if (parsed.zoned) {
    return `zoned:${collapseSpaces(raw).toUpperCase()}`;
  }

  return `wall:${parsed.day}|${parsed.startMinutes ?? ''}`;
}

function collapseSpaces(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

const FNV_PRIME = 0x01000193;
const FNV_OFFSET_A = 0x811c9dc5;
const FNV_OFFSET_B = 0x9e3779b9;

function fnv1a(text: string, seed: number): number {
  let hash = seed >>> 0;
  for (let k = 0; k < text.length; k++) {
    hash ^= text.charCodeAt(k);
    hash = Math.imul(hash, FNV_PRIME) >>> 0;
  }

  return hash >>> 0;
}

function hash64Hex(text: string): string {
  return (
    fnv1a(text, FNV_OFFSET_A).toString(16).padStart(8, '0') +
    fnv1a(text, FNV_OFFSET_B).toString(16).padStart(8, '0')
  );
}
