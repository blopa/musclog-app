import { MICRONUTRIENT_FORM_KEYS } from '@/constants/micronutrientFormKeys';
import type { MicrosData } from '@/database/models/Food';
import { parseLocalizedDecimalString } from '@/utils/localizedDecimalInput';

export type MicronutrientFormKey = (typeof MICRONUTRIENT_FORM_KEYS)[number];

export type MicronutrientFormStrings = Record<MicronutrientFormKey, string>;

export function createEmptyMicronutrientFormStrings(): MicronutrientFormStrings {
  return Object.fromEntries(
    MICRONUTRIENT_FORM_KEYS.map((k) => [k, ''])
  ) as MicronutrientFormStrings;
}

export function parseMicronutrientFormStringsToPartial(
  form: MicronutrientFormStrings,
  decimalSeparator: ',' | '.'
): Partial<MicrosData> {
  const out: Partial<MicrosData> = {};
  for (const key of MICRONUTRIENT_FORM_KEYS) {
    const trimmed = form[key].trim();
    if (trimmed === '') {
      continue;
    }

    const n = parseLocalizedDecimalString(trimmed, decimalSeparator);
    if (Number.isFinite(n)) {
      out[key] = n;
    }
  }

  return out;
}
