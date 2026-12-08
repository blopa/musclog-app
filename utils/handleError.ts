import { isProduction } from '@/utils/app';

import { captureException } from './sentry';
import { showSnackbar, type SnackbarOptions } from './snackbarService';

type HandleErrorOptions = {
  sendToSentry?: boolean;
  showSnackbar?: boolean;
  snackbarMessage?: string;
  snackbarOptions?: SnackbarOptions;
  consoleMessage?: string;
  tags?: Record<string, string>;
};

export function handleError(
  error: unknown,
  context: string,
  options: HandleErrorOptions = {}
): void {
  void reportThenNotify(error, context, options);
}

async function reportThenNotify(
  error: unknown,
  context: string,
  options: HandleErrorOptions
): Promise<void> {
  const {
    sendToSentry = true,
    showSnackbar: shouldShowSnackbar = true,
    snackbarMessage,
    snackbarOptions,
    consoleMessage,
    tags,
  } = options;

  if (sendToSentry) {
    // A hint's `data` is never serialized onto the event, so the context must travel as a tag.
    try {
      await captureException(error, { captureContext: { tags: { ...tags, context } } });
    } catch (reportingError) {
      console.error('Failed to report error to Sentry:', reportingError);
    }
  }

  if (!isProduction()) {
    console.error(consoleMessage || `Error in ${context}:`, error);
  }

  if (shouldShowSnackbar && snackbarMessage) {
    showSnackbar('error', snackbarMessage, snackbarOptions);
  }
}
