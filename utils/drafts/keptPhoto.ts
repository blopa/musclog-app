import { keepDraftPhoto } from '@/utils/drafts/draftImages';
import { handleError } from '@/utils/handleError';

export function keptPhoto(folder: string, uri: string): string {
  try {
    return keepDraftPhoto(folder, uri);
  } catch (error) {
    handleError(error, 'drafts.keepPhoto', { showSnackbar: false });

    return uri;
  }
}
