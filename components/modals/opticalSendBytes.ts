export interface TransferByteFormatters {
  formatInteger: (value: number) => string;
  formatRoundedDecimal: (
    value: number,
    fractionDigits: number,
    options?: Intl.NumberFormatOptions
  ) => string;
}

const KB = 1024;
const MB = 1024 * 1024;

const DECIMAL_KB_CEILING = 10 * KB;

/**
 * The app's decimal formatter drops a trailing zero by default, which would print one payload as
 * "2 KB" and the next as "2.1 KB" — a readout whose precision changes with the value reads as a
 * glitch, so the decimal place is pinned on.
 */
const ONE_DECIMAL: Intl.NumberFormatOptions = { minimumFractionDigits: 1 };

export function formatTransferBytes(bytes: number, format: TransferByteFormatters): string {
  if (bytes < DECIMAL_KB_CEILING) {
    return `${format.formatRoundedDecimal(bytes / KB, 1, ONE_DECIMAL)} KB`;
  }

  if (bytes < MB) {
    return `${format.formatInteger(Math.round(bytes / KB))} KB`;
  }

  return `${format.formatRoundedDecimal(bytes / MB, 1, ONE_DECIMAL)} MB`;
}
