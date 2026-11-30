export const COMBINING_MARKS = /[\u0300-\u036f]/g;

export function stripDiacritics(text: string): string {
  try {
    return text.normalize('NFD').replace(COMBINING_MARKS, '');
  } catch {
    // A runtime without String.prototype.normalize still gets consistent (if less forgiving)
    // matching: the index and the query are both built on that same device.
    return text;
  }
}

export function foldSpoken(text: string): string {
  return stripDiacritics(text.toLowerCase());
}

export function spokenWords(words: string): ReadonlySet<string> {
  return new Set(foldSpoken(words).split(/\s+/).filter(Boolean));
}
