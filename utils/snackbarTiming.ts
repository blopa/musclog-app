export type SnackbarKind = 'success' | 'error';

export const SNACKBAR_DEFAULT_MS = 4000;
export const SNACKBAR_ERROR_MS = 7000;
export const SNACKBAR_ACTION_MIN_MS = 8000;

export function snackbarDurationMs(
  kind: SnackbarKind,
  { duration, hasAction }: { duration?: number; hasAction: boolean }
): number {
  const requested = duration ?? (kind === 'error' ? SNACKBAR_ERROR_MS : SNACKBAR_DEFAULT_MS);
  if (requested <= 0) {
    return 0;
  }

  return hasAction ? Math.max(requested, SNACKBAR_ACTION_MIN_MS) : requested;
}
