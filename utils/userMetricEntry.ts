import type { Units } from '@/constants/settings';
import { displayToCm, displayToKg } from '@/utils/unitConversion';

export type MetricEntryField = 'weight' | 'body_fat' | 'height' | 'mood';

export type MetricEntryDraft = {
  weight: number;
  bodyFat: number;
  height: number;
  mood: number;
};

export type MetricEntryRow = {
  type: MetricEntryField;
  value: number;
  unit: string;
  date: number;
  timezone: string;
  note?: string;
};

const ENTRY_ORDER: readonly MetricEntryField[] = ['weight', 'body_fat', 'height', 'mood'];

export function markTouched(
  touched: readonly MetricEntryField[],
  field: MetricEntryField
): readonly MetricEntryField[] {
  return touched.includes(field) ? touched : [...touched, field];
}

export function buildMetricEntryRows(input: {
  touched: readonly MetricEntryField[];
  draft: MetricEntryDraft;
  units: Units;
  date: number;
  timezone: string;
  note?: string;
}): MetricEntryRow[] {
  const { touched, draft, units, date, timezone } = input;
  const note = input.note?.trim() || undefined;
  const values: Record<MetricEntryField, { value: number; unit: string }> = {
    weight: { value: displayToKg(draft.weight, units), unit: 'kg' },
    body_fat: { value: draft.bodyFat, unit: '%' },
    height: { value: displayToCm(draft.height, units), unit: 'cm' },
    mood: { value: draft.mood, unit: '' },
  };

  return ENTRY_ORDER.filter((field) => touched.includes(field)).map((field) => ({
    type: field,
    ...values[field],
    date,
    timezone,
    ...(note ? { note } : {}),
  }));
}
