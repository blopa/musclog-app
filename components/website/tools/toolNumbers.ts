export function parseToolNumber(text: string | null | undefined): number | null {
  const compact = (text ?? '').replace(/\s/g, '');
  if (!/^\d+([.,]\d+)?$|^[.,]\d+$/.test(compact)) {
    return null;
  }

  const value = Number(compact.replace(',', '.'));
  return Number.isFinite(value) ? value : null;
}

export function isWholeInRange(value: number | null, min: number, max: number): value is number {
  return value !== null && Number.isInteger(value) && value >= min && value <= max;
}

export function isInRange(value: number | null, min: number, max: number): value is number {
  return value !== null && Number.isFinite(value) && value >= min && value <= max;
}
