const LEFT_ODD = [
  '0001101',
  '0011001',
  '0010011',
  '0111101',
  '0100011',
  '0110001',
  '0101111',
  '0111011',
  '0110111',
  '0001011',
];
const PARITY_BY_LEAD_DIGIT = [
  'OOOOOO',
  'OOEOEE',
  'OOEEOE',
  'OOEEEO',
  'OEOOEE',
  'OEEOOE',
  'OEEEOO',
  'OEOEOE',
  'OEOEEO',
  'OEEOEO',
];
const UPC_E_PARITY_BY_CHECK_DIGIT = [
  'EEEOOO',
  'EEOEOO',
  'EEOOEO',
  'EEOOOE',
  'EOEEOO',
  'EOOEEO',
  'EOOOEE',
  'EOEOEO',
  'EOEOOE',
  'EOOEOE',
];
const END_GUARD = '101';
const MIDDLE_GUARD = '01010';
const UPC_E_END_GUARD = '010101';

export type BarcodeSymbol = {
  digits: string;
  modules: string;
};

const invert = (pattern: string) => pattern.replace(/[01]/g, (bit) => (bit === '1' ? '0' : '1'));
const rightPattern = (digit: number) => invert(LEFT_ODD[digit]);
const evenPattern = (digit: number) => [...rightPattern(digit)].reverse().join('');
const leftPattern = (digit: number, parity: string) =>
  parity === 'O' ? LEFT_ODD[digit] : evenPattern(digit);

function hasValidCheckDigit(digits: string): boolean {
  const sum = [...digits]
    .reverse()
    .reduce((total, digit, index) => total + Number(digit) * (index % 2 === 0 ? 1 : 3), 0);

  return sum % 10 === 0;
}

function expandUpcE(digits: string): string {
  const [system, a, b, c, d, e, last, check] = digits;

  if (last <= '2') {
    return `${system}${a}${b}${last}0000${c}${d}${e}${check}`;
  }

  if (last === '3') {
    return `${system}${a}${b}${c}00000${d}${e}${check}`;
  }

  if (last === '4') {
    return `${system}${a}${b}${c}${d}00000${e}${check}`;
  }

  return `${system}${a}${b}${c}${d}${e}0000${last}${check}`;
}

function isUpcE(digits: string): boolean {
  return digits.length === 8 && digits.startsWith('0') && hasValidCheckDigit(expandUpcE(digits));
}

function encodeUpcE(digits: string): string {
  const parity = UPC_E_PARITY_BY_CHECK_DIGIT[Number(digits[7])];
  const body = [...digits.slice(1, 7)].map((digit, index) =>
    leftPattern(Number(digit), parity[index])
  );

  return [END_GUARD, ...body, UPC_E_END_GUARD].join('');
}

function encodeHalves(left: string[], right: number[]): string {
  return [END_GUARD, ...left, MIDDLE_GUARD, ...right.map(rightPattern), END_GUARD].join('');
}

export function barcodeSymbol(barcode: string | null | undefined): BarcodeSymbol | null {
  let digits = barcode?.trim() ?? '';

  if (digits.length === 14 && digits.startsWith('0')) {
    digits = digits.slice(1);
  }

  if (!/^(\d{8}|\d{12}|\d{13})$/.test(digits)) {
    return null;
  }

  if (isUpcE(digits)) {
    return { digits, modules: encodeUpcE(digits) };
  }

  if (!hasValidCheckDigit(digits)) {
    return null;
  }

  const values = [...digits.padStart(digits.length === 8 ? 8 : 13, '0')].map(Number);

  if (values.length === 8) {
    const left = values.slice(0, 4).map((digit) => LEFT_ODD[digit]);
    return { digits, modules: encodeHalves(left, values.slice(4)) };
  }

  const [lead, ...rest] = values;
  const left = rest
    .slice(0, 6)
    .map((digit, index) => leftPattern(digit, PARITY_BY_LEAD_DIGIT[lead][index]));

  return { digits, modules: encodeHalves(left, rest.slice(6)) };
}
