import type { PhotoDraftKind } from '@/utils/drafts/draftStore';

export const DRAFT_KEEPS_PHOTOS = false;

export function toStoredImage(uri: string | null | undefined): string | undefined {
  return uri && /^https?:\/\//.test(uri) ? uri : undefined;
}

export function fromStoredImage(stored: string | null | undefined): string | undefined {
  return stored ?? undefined;
}

export function keepDraftPhoto(folder: PhotoDraftKind, uri: string): string {
  return uri;
}

export function snapshotDraftPhotos(folder: string): string[] {
  return [];
}

export function releaseDraftPhotos(data: unknown): void {}

export async function removeDraftPhotos(
  folder: string,
  snapshot: string[],
  retainedData?: unknown
): Promise<void> {}
