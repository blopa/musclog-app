/**
 * Hermes-safe text folding and tokenization helpers.
 *
 * Pure on purpose (no React Native, no database) and free of Unicode property escapes so every
 * caller — exercise search, voice commands, and tests — behaves identically on Hermes, Node, and
 * web.
 */

/** Combining marks left behind by NFD (é -> e + U+0301). Spelled as a range, not `\p{M}`. */
export const COMBINING_MARKS = /[\u0300-\u036f]/g;

/** Strips combining diacritics via NFD, falling back to `text` when `normalize` is unavailable. */
export function stripDiacritics(text: string): string {
  try {
    return text.normalize('NFD').replace(COMBINING_MARKS, '');
  } catch {
    // A runtime without String.prototype.normalize still gets consistent (if less forgiving)
    // matching: the index and the query are both built on that same device.
    return text;
  }
}

/** Lowercases and removes combining diacritics for accent-insensitive matching. */
export function foldSpoken(text: string): string {
  return stripDiacritics(text.toLowerCase());
}

/** Splits `words` on whitespace into a folded set, dropping empty tokens. */
export function spokenWords(words: string): ReadonlySet<string> {
  return new Set(foldSpoken(words).split(/\s+/).filter(Boolean));
}
