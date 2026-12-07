import { runWithUndo, showUndoSnackbar } from '@/utils/undoSnackbar';
import { handleError } from '@/utils/handleError';
import { showSnackbar } from '@/utils/snackbarService';

jest.mock('@/utils/snackbarService', () => ({ showSnackbar: jest.fn() }));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn(async () => undefined) }));
jest.mock('@/lang/lang', () => ({
  __esModule: true,
  default: { t: (key: string) => key },
}));

const mockShowSnackbar = showSnackbar as jest.Mock;
const mockHandleError = handleError as jest.Mock;

beforeEach(() => {
  jest.clearAllMocks();
});

function openUndo(undo: () => Promise<unknown>) {
  showUndoSnackbar({ message: 'Note deleted', undo, context: 'test.context' });
  const options = mockShowSnackbar.mock.calls[0][2];
  return options.onAction as () => void;
}

describe('showUndoSnackbar', () => {
  it('shows a success snackbar with an Undo action', () => {
    showUndoSnackbar({ message: 'Note deleted', undo: jest.fn(), context: 'test.context' });

    expect(mockShowSnackbar).toHaveBeenCalledWith(
      'success',
      'Note deleted',
      expect.objectContaining({ action: 'snackbar.undo' })
    );
  });

  it('runs the undo when Undo is pressed', async () => {
    const undo = jest.fn().mockResolvedValue(undefined);
    const onAction = openUndo(undo);

    onAction();
    await Promise.resolve();

    expect(undo).toHaveBeenCalledTimes(1);
    expect(mockHandleError).not.toHaveBeenCalled();
  });

  it('reports a failing undo with its context and the undoFailed message', async () => {
    const failure = new Error('db closed');
    const onAction = openUndo(jest.fn().mockRejectedValue(failure));

    onAction();
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(mockHandleError).toHaveBeenCalledWith(failure, 'test.context', {
      snackbarMessage: 'snackbar.undoFailed',
    });
  });
});

describe('runWithUndo', () => {
  const params = {
    errorMessage: 'delete failed',
    errorContext: 'test.delete',
    message: 'Note deleted',
    undo: jest.fn(),
    undoContext: 'test.undo',
  };

  it('offers Undo once the change went through', async () => {
    await expect(runWithUndo({ ...params, run: async () => undefined })).resolves.toBe(true);

    expect(mockShowSnackbar).toHaveBeenCalledWith('success', 'Note deleted', expect.anything());
    expect(mockHandleError).not.toHaveBeenCalled();
  });

  it('reports a failed change and offers no Undo', async () => {
    const failure = new Error('locked');

    await expect(runWithUndo({ ...params, run: () => Promise.reject(failure) })).resolves.toBe(
      false
    );

    expect(mockHandleError).toHaveBeenCalledWith(failure, 'test.delete', {
      snackbarMessage: 'delete failed',
    });
    expect(mockShowSnackbar).not.toHaveBeenCalled();
  });
});
