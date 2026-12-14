export const DRAFT_KEEPS_PHOTOS = false;

export function toStoredImage(uri: string | null | undefined): string | undefined {
  return uri && /^https?:\/\//.test(uri) ? uri : undefined;
}

export function fromStoredImage(stored: string | null | undefined): string | undefined {
  return stored ?? undefined;
}

export function keepDraftPhoto(folder: string, uri: string): string {
  return uri;
}

export async function removeDraftPhotos(folder: string): Promise<void> {}
