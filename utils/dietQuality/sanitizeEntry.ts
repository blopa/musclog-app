import { CORE_MICRO_KEYS } from './targets';
import type { CoreMicroKey, DietQualityFoodEntry } from './types';

export type SanitizedMicroKey = 'saturatedFat' | 'sodium' | 'sugar' | CoreMicroKey;

export type SanitizedDietEntry = {
  dayKey: number;
  foodId?: string;
  foodName?: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number | undefined;
  micros: Partial<Record<SanitizedMicroKey, number>>;
};

const OWN_RULE_SOURCES = new Set(['cnf', 'foundation']);
const EXTERNAL_SOURCES = new Set(['ai', 'openfood', 'usda', 'musclog']);
const UNSTATED_WHEN_ZERO = new Set<SanitizedMicroKey>(['sugar', 'saturatedFat', 'sodium']);
const FIBER_UNKNOWN_WHEN_ZERO_SOURCES = new Set(['openfood', 'musclog']);
const ALL_SANITIZED_MICRO_KEYS: readonly SanitizedMicroKey[] = [
  'saturatedFat',
  'sodium',
  'sugar',
  ...CORE_MICRO_KEYS,
];

function sanitizeNonNegative(value: number | undefined): number | undefined {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return undefined;
  }

  return Math.max(0, value);
}

function isExternalSnapshotEntry(entry: DietQualityFoodEntry): boolean {
  if (entry.fromSnapshotMicros !== true) {
    return false;
  }

  const source = entry.foodSource ?? '';
  if (OWN_RULE_SOURCES.has(source)) {
    return false;
  }

  return EXTERNAL_SOURCES.has(source) || entry.isAiGenerated === true;
}

/**
 * Normalizes a single logged food entry for diet-quality scoring while preserving the
 * distinction between a true zero and an unknown/unstated nutrient value.
 */
export function sanitizeDietEntry(entry: DietQualityFoodEntry): SanitizedDietEntry {
  const calories = sanitizeNonNegative(entry.calories) ?? 0;
  const protein = sanitizeNonNegative(entry.protein) ?? 0;
  const carbs = sanitizeNonNegative(entry.carbs) ?? 0;
  const fat = sanitizeNonNegative(entry.fat) ?? 0;

  let fiber = sanitizeNonNegative(entry.fiber);
  if (fiber === 0 && carbs > 0 && FIBER_UNKNOWN_WHEN_ZERO_SOURCES.has(entry.foodSource ?? '')) {
    fiber = undefined;
  }

  const micros: Partial<Record<SanitizedMicroKey, number>> = {};
  const externalSnapshot = isExternalSnapshotEntry(entry);
  const rawMicros = entry.micros;

  if (rawMicros) {
    for (const key of ALL_SANITIZED_MICRO_KEYS) {
      const sanitized = sanitizeNonNegative(rawMicros[key]);
      if (sanitized === undefined) {
        continue;
      }

      if (
        externalSnapshot &&
        UNSTATED_WHEN_ZERO.has(key) &&
        sanitized === 0 &&
        entry.currentFoodMicros?.[key] !== 0
      ) {
        continue;
      }

      micros[key] = sanitized;
    }
  }

  // Zero-macro inference runs after source/snapshot unknown rules so 0 carbs or 0 fat
  // still proves zero fiber, sugar, or saturated fat.
  if (carbs === 0) {
    if (fiber === undefined) {
      fiber = 0;
    }

    if (micros.sugar === undefined) {
      micros.sugar = 0;
    }
  }

  if (fat === 0 && micros.saturatedFat === undefined) {
    micros.saturatedFat = 0;
  }

  return {
    dayKey: entry.dayKey,
    foodId: entry.foodId,
    foodName: entry.foodName,
    calories,
    protein,
    carbs,
    fat,
    fiber,
    micros,
  };
}
