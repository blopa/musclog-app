import { truncateCodePoints } from '@/utils/truncateCodePoints';

export const MAX_NOTE_LENGTH = 1000;

export function normalizeNote(raw: string | null | undefined): string | undefined {
  const trimmed = raw?.trim();
  if (!trimmed) {
    return undefined;
  }

  return truncateCodePoints(trimmed, MAX_NOTE_LENGTH) || undefined;
}
