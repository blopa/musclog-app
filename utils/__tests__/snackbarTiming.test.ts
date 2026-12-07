import {
  SNACKBAR_ACTION_MIN_MS,
  SNACKBAR_DEFAULT_MS,
  SNACKBAR_ERROR_MS,
  snackbarDurationMs,
} from '@/utils/snackbarTiming';

describe('snackbarDurationMs', () => {
  it('gives an error longer to be read than a plain message', () => {
    expect(snackbarDurationMs('success', { hasAction: false })).toBe(SNACKBAR_DEFAULT_MS);
    expect(snackbarDurationMs('error', { hasAction: false })).toBe(SNACKBAR_ERROR_MS);
    expect(SNACKBAR_ERROR_MS).toBeGreaterThan(SNACKBAR_DEFAULT_MS);
  });

  it('keeps a message with an action up long enough to press it', () => {
    expect(snackbarDurationMs('success', { duration: 2000, hasAction: true })).toBe(
      SNACKBAR_ACTION_MIN_MS
    );
    expect(snackbarDurationMs('error', { hasAction: true })).toBe(SNACKBAR_ACTION_MIN_MS);
  });

  it('honours a longer requested duration', () => {
    expect(snackbarDurationMs('success', { duration: 12000, hasAction: true })).toBe(12000);
    expect(snackbarDurationMs('success', { duration: 5000, hasAction: false })).toBe(5000);
  });

  it('keeps a zero duration as "until dismissed"', () => {
    expect(snackbarDurationMs('error', { duration: 0, hasAction: true })).toBe(0);
    expect(snackbarDurationMs('success', { duration: 0, hasAction: false })).toBe(0);
  });
});
