import { Q } from '@nozbe/watermelondb';

/**
 * Returns trimmed barcode lookup candidates, normalizing between 12-digit UPC-A
 * and leading-zero 13-digit EAN-13 representations.
 */
export function barcodeLookupCandidates(raw: string): string[] {
  const trimmed = raw.trim();
  if (!trimmed) {
    return [];
  }

  const candidates = [trimmed];
  if (/^\d+$/.test(trimmed)) {
    if (trimmed.length === 12) {
      candidates.push(`0${trimmed}`);
    } else if (trimmed.length === 13 && trimmed.startsWith('0')) {
      candidates.push(trimmed.slice(1));
    }
  }

  return candidates;
}

export function barcodeCondition(candidates: readonly string[]) {
  return candidates.length === 1
    ? Q.where('barcode', candidates[0])
    : Q.where('barcode', Q.oneOf([...candidates]));
}
