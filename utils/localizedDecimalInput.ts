import { roundToDecimalPlaces } from './roundDecimal';

export function getDecimalSeparator(locale: string): ',' | '.' {
  try {
    const parts = new Intl.NumberFormat(locale, { useGrouping: false }).formatToParts(1.1);
    const dec = parts.find((p) => p.type === 'decimal');
    return dec?.value === ',' ? ',' : '.';
  } catch {
    return '.';
  }
}

export function sanitizeLocalizedDecimalInput(
  raw: string,
  decimalSeparator: ',' | '.',
  maxFractionDigits = 2
): string {
  const sep = decimalSeparator === ',' ? ',' : '.';
  const sepRe = sep === ',' ? ',' : '\\.';
  const allowed = new RegExp(`[^0-9${sepRe}]`, 'g');
  const s = raw.replace(allowed, '');

  const first = s.indexOf(decimalSeparator);
  if (first === -1) {
    return s;
  }

  const intPart = s.slice(0, first).replace(new RegExp(sepRe, 'g'), '');
  const rest = s.slice(first + 1).replace(new RegExp(sepRe, 'g'), '');
  const fracPart = rest.slice(0, maxFractionDigits);

  if (fracPart.length === 0 && s.endsWith(decimalSeparator)) {
    const out = intPart + decimalSeparator;
    return out.startsWith(decimalSeparator) ? `0${out}` : out;
  }

  let out = fracPart.length > 0 ? intPart + decimalSeparator + fracPart : intPart;
  if (out.startsWith(decimalSeparator)) {
    out = `0${out}`;
  }

  return out;
}

export function parseLocalizedDecimalString(
  value: string,
  decimalSeparator: ',' | '.',
  maxFractionDigits = 2
): number {
  const s = value.trim();
  if (!s || s === '-') {
    return 0;
  }

  const negative = s.startsWith('-');
  const unsigned = negative ? s.slice(1).trim() : s;
  if (!unsigned) {
    return 0;
  }

  let normalized: string;
  if (decimalSeparator === ',') {
    normalized = unsigned.replace(/\./g, '').replace(',', '.');
  } else {
    normalized = unsigned.replace(/,/g, '');
  }

  let n = parseFloat(normalized);
  if (Number.isNaN(n)) {
    return 0;
  }

  if (negative) {
    n = -Math.abs(n);
  }

  return roundToDecimalPlaces(n, maxFractionDigits);
}

export function sanitizeLocalizedSignedDecimalInput(
  raw: string,
  decimalSeparator: ',' | '.',
  maxFractionDigits = 1
): string {
  if (raw === '') {
    return '';
  }

  const trimmed = raw.trim();
  const neg = trimmed.startsWith('-');
  const body = neg ? trimmed.slice(1) : trimmed;
  const sanitized = sanitizeLocalizedDecimalInput(body, decimalSeparator, maxFractionDigits);
  if (!neg) {
    return sanitized;
  }

  if (sanitized === '') {
    return '-';
  }

  return `-${sanitized}`;
}

export function sanitizeLocalizedIntegerInput(raw: string): string {
  return raw.replace(/[^0-9]/g, '');
}

export function parseStrictLocalizedNumber(
  text: string | undefined,
  decimalSeparator: ',' | '.'
): number | null {
  const trimmed = (text ?? '').trim();
  const pattern = decimalSeparator === ',' ? /^\d+(,\d+)?$/ : /^\d+(\.\d+)?$/;
  return pattern.test(trimmed) ? Number(trimmed.replace(',', '.')) : null;
}
