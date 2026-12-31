import type { LabelEnergyUnitChoice } from '@/constants/settings';
import type { OcrResult } from '@/services/OcrService';
import { printedEnergies } from '@/utils/labelEnergy';
import { type PrintedLabel, readPrintedLabel } from '@/utils/labelNutrients';
import { type LabelRow, readTable } from '@/utils/labelTable';
import { printsOnlyServings } from '@/utils/labelWeight';
import { classifyLabelText } from '@/utils/nutritionLabelText';
import { ocrRowsText } from '@/utils/ocrRows';
import { nutritionRules } from '@/utils/rules/nutrition';

export const LABEL_MACROS = ['protein', 'carbs', 'fat'] as const;
export const LABEL_TILES = ['kcal', ...LABEL_MACROS] as const;

export type LabelTile = (typeof LABEL_TILES)[number];
type LabelValue = LabelTile | 'fiber';
type LabelValues = Partial<Record<LabelValue, number>>;
export type CheckedLabel = PrintedLabel & Record<LabelTile, number>;

export type LabelFrame = {
  seen: LabelValues;
  checked?: CheckedLabel;
  looksLikeLabel: boolean;
  isPerServing?: boolean;
};

export type LabelReading = {
  values: LabelValues;
  checked?: CheckedLabel;
  isPerServing?: boolean;
};

export type LabelStatus =
  | { kind: 'preparing' }
  | { kind: 'point' }
  | { kind: 'looking'; missing: LabelTile[] }
  | { kind: 'unchecked' }
  | { kind: 'checked' }
  | { kind: 'checkedPerServing' }
  | { kind: 'stuck' }
  | { kind: 'stuckPartial' };

const NOTHING_FROM_A_MODEL = {
  fat: Number.NaN,
  carbs: Number.NaN,
  protein: Number.NaN,
  fiber: Number.NaN,
  kcal: Number.NaN,
  grams: Number.NaN,
};

const { windowFrames, lockAfterFrames, stuckAfterFrames, maxMacroG } = nutritionRules.liveLabel;

const isChecked = (label: PrintedLabel): label is CheckedLabel =>
  LABEL_TILES.every((value) => label[value] !== undefined);

function seenIn(layout: string): LabelValues {
  const table = readTable(layout);
  const macro = (row: LabelRow) => {
    const value = table.get(row)?.[0]?.[0];

    return value !== undefined && value <= maxMacroG ? value : undefined;
  };

  const energies = printedEnergies(layout);
  const values: LabelValues = {
    kcal: (energies.find(({ unit }) => unit === 'kcal') ?? energies[0])?.kcal,
    protein: macro('protein'),
    carbs: macro('carbohydrate'),
    fat: macro('fat'),
    fiber: macro('fiber'),
  };

  return Object.fromEntries(Object.entries(values).filter(([, value]) => value !== undefined));
}

export function readLabelFrame(
  { text, blocks }: Pick<OcrResult, 'text' | 'blocks'>,
  energyUnit: LabelEnergyUnitChoice
): LabelFrame {
  const rows = ocrRowsText({ blocks });
  const printed = readPrintedLabel({ text, rows }, NOTHING_FROM_A_MODEL, energyUnit);
  const looksLikeLabel = classifyLabelText(text) === 'label';

  if (isChecked(printed)) {
    const { kcal, protein, carbs, fat, fiber } = printed;

    return {
      checked: printed,
      seen: { kcal, protein, carbs, fat, fiber },
      looksLikeLabel,
      ...(printed.isPerServing && { isPerServing: true }),
    };
  }

  return {
    seen: { ...seenIn(text), ...seenIn(rows) },
    looksLikeLabel,
    ...(printsOnlyServings(text) && { isPerServing: true }),
  };
}

export function readingOfStill({ seen, checked, isPerServing }: LabelFrame): LabelReading {
  return { values: seen, ...(checked && { checked }), ...(isPerServing && { isPerServing }) };
}

export const frameScore = ({ seen, checked }: LabelFrame): number =>
  LABEL_TILES.filter((value) => seen[value] !== undefined).length +
  (checked ? LABEL_TILES.length : 0);

export const labelReadingKey = (label: CheckedLabel): string =>
  [...LABEL_TILES.map((value) => label[value]), label.isPerServing ?? false].join('|');

function mostSeen(values: number[]): number | undefined {
  const counts = new Map<number, number>();
  let best: number | undefined;

  for (const value of values) {
    const count = (counts.get(value) ?? 0) + 1;
    counts.set(value, count);
    if (best === undefined || count >= (counts.get(best) ?? 0)) {
      best = value;
    }
  }

  return best;
}

function lockedLabel(frames: LabelFrame[]): CheckedLabel | undefined {
  const counts = new Map<string, number>();

  for (const { checked } of [...frames].reverse()) {
    if (checked) {
      const key = labelReadingKey(checked);
      const count = (counts.get(key) ?? 0) + 1;
      if (count >= lockAfterFrames) {
        return checked;
      }

      counts.set(key, count);
    }
  }

  return undefined;
}

// ML Kit's wording while Google Play services is still fetching the recognizer.
export const isTextReaderDownloading = (error: unknown): boolean =>
  /optional module/i.test(error instanceof Error ? error.message : String(error));

export const keepRecentFrames = (frames: LabelFrame[], next: LabelFrame): LabelFrame[] =>
  [...frames, next].slice(-windowFrames);

export function combineLabelFrames(frames: LabelFrame[]): LabelReading {
  const checked = lockedLabel(frames);
  const values: LabelValues = {};

  for (const value of [...LABEL_TILES, 'fiber' as const]) {
    const seen = checked
      ? checked[value]
      : mostSeen(frames.flatMap(({ seen }) => seen[value] ?? []));
    if (seen !== undefined) {
      values[value] = seen;
    }
  }

  const read = frames.filter(({ seen }) => Object.keys(seen).length > 0);
  const isPerServing = checked
    ? checked.isPerServing
    : read.filter((frame) => frame.isPerServing).length * 2 > read.length;

  return { values, ...(checked && { checked }), ...(isPerServing && { isPerServing }) };
}

export const hasLabelMacro = ({ values }: LabelReading): boolean =>
  LABEL_MACROS.some((macro) => values[macro] !== undefined);

export function labelStatus(reading: LabelReading, framesRead: number): LabelStatus {
  if (reading.checked) {
    return { kind: reading.isPerServing ? 'checkedPerServing' : 'checked' };
  }

  if (framesRead >= stuckAfterFrames) {
    return { kind: hasLabelMacro(reading) ? 'stuckPartial' : 'stuck' };
  }

  const missing = LABEL_TILES.filter((value) => reading.values[value] === undefined);
  if (missing.length === LABEL_TILES.length) {
    return { kind: 'point' };
  }

  return missing.length > 0 ? { kind: 'looking', missing } : { kind: 'unchecked' };
}
