import i18n from '@/lang/lang';
import { handleError } from '@/utils/handleError';
import { showSnackbar } from '@/utils/snackbarService';

export function showUndoSnackbar(params: {
  message: string;
  undo: () => Promise<unknown>;
  context: string;
}): void {
  showSnackbar('success', params.message, {
    action: i18n.t('snackbar.undo'),
    onAction: () => {
      params.undo().catch((error) =>
        handleError(error, params.context, {
          snackbarMessage: i18n.t('snackbar.undoFailed'),
        })
      );
    },
  });
}

export async function runWithUndo(params: {
  run: () => Promise<unknown>;
  errorMessage: string;
  errorContext: string;
  message: string;
  undo: () => Promise<unknown>;
  undoContext: string;
}): Promise<boolean> {
  try {
    await params.run();
  } catch (error) {
    handleError(error, params.errorContext, { snackbarMessage: params.errorMessage });

    return false;
  }

  showUndoSnackbar({ message: params.message, undo: params.undo, context: params.undoContext });

  return true;
}
