import { documentParser } from '@/utils/openLinkDocument';

import {
  type FoodLogDraft,
  type FoodLogParseError,
  MAX_FOOD_LOG_BYTES,
  normalizeFoodLog,
} from './contract';

export type FoodLogParseResult =
  { ok: true; log: FoodLogDraft; skippedFoods: number } | { ok: false; error: FoodLogParseError };

export const parseFoodLogText = documentParser<FoodLogParseResult>({
  kind: 'food',
  maxBytes: MAX_FOOD_LOG_BYTES,
  normalize: normalizeFoodLog,
  fail: (error) => ({ ok: false, error }),
});
