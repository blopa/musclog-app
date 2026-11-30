export const MAX_NOTE_LENGTH = 1000;

export function normalizeNote(raw: string | null | undefined): string | undefined {
  return raw?.trim().slice(0, MAX_NOTE_LENGTH) || undefined;
}
