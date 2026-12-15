import { Q } from '@nozbe/watermelondb';
import type { Where } from '@nozbe/watermelondb/QueryDescription';

/**
 * The pieces of a search term between its `%`, `_` and `\` characters. Those three are LIKE
 * wildcards (or the escape), and the term is typed text, so none of them may reach `Q.like` as
 * itself. Do NOT use `Q.sanitizeLikeString` instead: it turns every non-ASCII-alphanumeric
 * character into `_`, which breaks Cyrillic, accented and CJK text.
 */
export function splitSafeLikeChunks(term: string): string[] {
  return term.split(/[\\%_]+/).filter(Boolean);
}

/** `column` contains every piece of `term`, or null when the term has nothing to search for. */
export function containsAllChunks(column: string, term: string): Where | null {
  const chunks = splitSafeLikeChunks(term.trim());
  if (chunks.length === 0) {
    return null;
  }

  const conditions = chunks.map((chunk) => Q.where(column, Q.like(`%${chunk}%`)));

  return conditions.length === 1 ? conditions[0] : Q.and(...conditions);
}
