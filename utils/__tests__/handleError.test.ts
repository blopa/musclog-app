import { handleError } from '../handleError';
import { showSnackbar } from '../snackbarService';

const mockCaptureException = jest.fn();

jest.mock('../sentry', () => ({
  captureException: (...args: unknown[]) => mockCaptureException(...args),
}));

jest.mock('../snackbarService', () => ({ showSnackbar: jest.fn() }));

jest.mock('@/utils/app', () => ({ isProduction: () => true }));

const mockShowSnackbar = jest.mocked(showSnackbar);

describe('handleError', () => {
  beforeEach(() => {
    mockCaptureException.mockReset();
  });

  it('sends the context as a Sentry tag, where it is actually attached to the event', async () => {
    const error = new Error('boom');

    await handleError(error, 'FoodSearchModal.handleSameAsYesterday');

    expect(mockCaptureException).toHaveBeenCalledWith(error, {
      captureContext: { tags: { context: 'FoodSearchModal.handleSameAsYesterday' } },
    });
  });

  it('does not report when sendToSentry is false', async () => {
    await handleError(new Error('boom'), 'ctx', { sendToSentry: false });

    expect(mockCaptureException).not.toHaveBeenCalled();
  });

  it('contains Sentry failures and still shows the requested snackbar', async () => {
    const originalConsoleError = console.error;
    const consoleError = jest.fn();
    console.error = consoleError;
    const reportingError = new Error('Sentry unavailable');
    const originalError = new Error('operation failed');
    mockCaptureException.mockRejectedValue(reportingError);

    try {
      await expect(
        handleError(originalError, 'test.context', {
          snackbarMessage: 'Something failed',
        })
      ).resolves.toBeUndefined();

      expect(consoleError).toHaveBeenCalledWith(
        'Failed to report error to Sentry:',
        reportingError
      );
      expect(mockShowSnackbar).toHaveBeenCalledWith('error', 'Something failed', undefined);
    } finally {
      console.error = originalConsoleError;
    }
  });
});
