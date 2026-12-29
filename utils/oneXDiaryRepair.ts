import type { MicrosData } from '@/database/models/Food';
import { amountPer100g } from '@/utils/nutrientUnits';
import { nutritionRules } from '@/utils/rules/nutrition';

const { macroToleranceShare, macroSlackG } = nutritionRules.microRepair.oneXDiary;

const UNREAD_1X_KEY = 'polyunsaturatedFat';

const ONE_X_DIARY_FIELDS: ReadonlySet<string> = new Set([
  'alcohol',
  'sugar',
  'monounsaturatedFat',
  UNREAD_1X_KEY,
  'saturatedFat',
  'transFat',
  'unsaturatedFat',
]);

export type OneXDiaryEntry = { micros: MicrosData; grams: number; carbs: number; fat: number };

export function isOneXDiaryMicros(micros: MicrosData): boolean {
  const keys = Object.keys(micros);

  return keys.length > 0 && keys.every((key) => ONE_X_DIARY_FIELDS.has(key));
}

function renameUnreadKey(micros: MicrosData): MicrosData {
  const { [UNREAD_1X_KEY]: unread, ...rest } = micros;

  return unread === undefined ? micros : { ...rest, polyFat: rest.polyFat ?? unread };
}

function per100g(micros: MicrosData, grams: number): MicrosData {
  return Object.fromEntries(
    Object.entries(micros).map(([key, total]) => [key, amountPer100g(total ?? 0, grams)])
  );
}

function fitsMacros(micros: MicrosData, { carbs, fat }: OneXDiaryEntry): boolean {
  const limit = (macro: number) => macro * (1 + macroToleranceShare) + macroSlackG;
  const unsaturated = Math.max(
    micros.unsaturatedFat ?? 0,
    (micros.monounsaturatedFat ?? 0) + (micros.polyFat ?? 0)
  );
  const fats = (micros.saturatedFat ?? 0) + (micros.transFat ?? 0) + unsaturated;

  return fats <= limit(fat) && (micros.sugar ?? 0) <= limit(carbs);
}

export function planOneXDiaryRepair(
  entries: readonly OneXDiaryEntry[]
): (MicrosData | undefined)[] {
  const judged = entries.map((entry) => {
    const stored = renameUnreadKey(entry.micros);
    const converted = per100g(stored, entry.grams);

    return {
      entry,
      stored,
      converted,
      fitsStored: fitsMacros(stored, entry),
      fitsConverted: fitsMacros(converted, entry),
    };
  });

  const onlyTotals = judged.filter((item) => !item.fitsStored && item.fitsConverted).length;
  const onlyPer100g = judged.filter((item) => item.fitsStored && !item.fitsConverted).length;
  const savedAsTotals =
    entries.some(({ micros }) => UNREAD_1X_KEY in micros) || onlyTotals > onlyPer100g;

  return judged.map(({ entry, stored, converted, fitsConverted }) => {
    if (savedAsTotals && fitsConverted && entry.grams !== 100) {
      return converted;
    }

    return stored === entry.micros ? undefined : stored;
  });
}
