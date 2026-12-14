import { keepDraftPhoto } from '@/utils/drafts/draftImages';
import type { PhotoDraftKind } from '@/utils/drafts/draftStore';
import { handleError } from '@/utils/handleError';

export function keptPhoto(folder: PhotoDraftKind, uri: string): string {
  try {
    return keepDraftPhoto(folder, uri);
  } catch (error) {
    handleError(error, 'drafts.keepPhoto', { showSnackbar: false });

    return uri;
  }
}
