import { randomUUID } from 'expo-crypto';
import { Directory, File, Paths } from 'expo-file-system';
import { documentDirectory } from 'expo-file-system/legacy';

import type { PhotoDraftKind } from '@/utils/drafts/draftStore';

const ROOT = 'drafts';
const newPhotos = new Set<string>();

export const DRAFT_KEEPS_PHOTOS = true;

const isRemote = (uri: string) => /^https?:\/\//.test(uri);

export function toStoredImage(uri: string | null | undefined): string | undefined {
  if (!uri) {
    return undefined;
  }

  return documentDirectory && uri.startsWith(documentDirectory)
    ? uri.slice(documentDirectory.length)
    : uri;
}

export function fromStoredImage(stored: string | null | undefined): string | undefined {
  if (!stored) {
    return undefined;
  }

  if (isRemote(stored)) {
    return stored;
  }

  const uri = stored.includes('://') ? stored : `${documentDirectory ?? ''}${stored}`;

  try {
    return new File(uri).exists ? uri : undefined;
  } catch {
    return undefined;
  }
}

export function keepDraftPhoto(folder: PhotoDraftKind, uri: string): string {
  const directory = new Directory(Paths.document, ROOT, folder);
  if (uri.startsWith(directory.uri)) {
    return uri;
  }

  directory.create({ intermediates: true, idempotent: true });
  const extension = uri.split('?')[0].split('.').pop() || 'jpg';
  const destination = new File(directory, `${randomUUID()}.${extension}`);
  new File(uri).copySync(destination);

  newPhotos.add(destination.uri);
  return destination.uri;
}

export function snapshotDraftPhotos(folder: string): string[] {
  const directory = new Directory(Paths.document, ROOT, folder);
  return directory.exists
    ? directory
        .list()
        .filter((entry): entry is File => entry instanceof File && !newPhotos.has(entry.uri))
        .map((file) => file.uri)
    : [];
}

function containsPhoto(value: unknown, uri: string): boolean {
  if (typeof value === 'string') {
    return value === uri || value === toStoredImage(uri);
  }

  if (Array.isArray(value)) {
    return value.some((item) => containsPhoto(item, uri));
  }

  if (value && typeof value === 'object') {
    return Object.values(value).some((item) => containsPhoto(item, uri));
  }

  return false;
}

export function releaseDraftPhotos(data: unknown): void {
  for (const uri of newPhotos) {
    if (containsPhoto(data, uri)) {
      newPhotos.delete(uri);
    }
  }
}

export async function removeDraftPhotos(
  folder: string,
  snapshot: string[],
  retainedData?: unknown
): Promise<void> {
  for (const uri of snapshot) {
    if (!containsPhoto(retainedData, uri)) {
      const file = new File(uri);
      if (file.exists) {
        file.delete();
      }
    }
  }
}
