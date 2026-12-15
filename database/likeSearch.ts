import { Q } from '@nozbe/watermelondb';
import type { Where } from '@nozbe/watermelondb/QueryDescription';

export function splitSafeLikeChunks(term: string): string[] {
  return term.split(/[\\%_]+/).filter(Boolean);
}

export function containsAllChunks(column: string, term: string): Where | null {
  const chunks = splitSafeLikeChunks(term.trim());
  if (chunks.length === 0) {
    return null;
  }

  const conditions = chunks.map((chunk) => Q.where(column, Q.like(`%${chunk}%`)));

  return conditions.length === 1 ? conditions[0] : Q.and(...conditions);
}
