import { randomUUID } from 'expo-crypto';
import { Directory, File, Paths } from 'expo-file-system';
import { documentDirectory } from 'expo-file-system/legacy';

import type { PhotoDraftKind } from '@/utils/drafts/draftStore';

const ROOT = 'drafts';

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

  return destination.uri;
}

export async function removeDraftPhotos(folder: string): Promise<void> {
  const directory = new Directory(Paths.document, ROOT, folder);
  if (directory.exists) {
    directory.delete();
  }
}
