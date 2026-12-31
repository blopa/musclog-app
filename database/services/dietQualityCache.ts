import 'react-native-get-random-values';

import AsyncStorage from '@react-native-async-storage/async-storage';
import CryptoJS from 'crypto-js';

import { DIET_QUALITY_CACHE } from '@/constants/misc';
import { decryptOptionalString, encryptOptionalString } from '@/database/encryptionHelpers';
import { getAppVersion } from '@/utils/appVersion';
import type { DietQualityWeeklyComparison } from '@/utils/dietQuality/types';
import { handleError } from '@/utils/handleError';

type CachedDietQuality = { fingerprint: string; payload: string };

type StampedRow = { _raw: object } | null | undefined;

export type DietQualityStampedRows = {
  logs: readonly StampedRow[];
  foods: readonly StampedRow[];
  portions: readonly StampedRow[];
  metrics: readonly StampedRow[];
  user: StampedRow;
  goal: StampedRow;
};

const STAMP_COLUMNS = {
  logs: ['id', 'updated_at', 'date', 'timezone', 'amount', 'portion_id', 'food_id'],
  foods: ['id', 'updated_at', 'name', 'source', 'is_ai_generated'],
  portions: ['id', 'updated_at', 'gram_weight'],
  metrics: ['id', 'updated_at'],
  user: ['gender', 'date_of_birth'],
  goal: ['id', 'updated_at', 'target_weight'],
} as const;

function stamp(rows: readonly StampedRow[], columns: readonly string[]): string {
  return rows
    .map((row) => {
      const raw = (row?._raw ?? {}) as Record<string, unknown>;

      return columns.map((column) => String(raw[column] ?? '')).join(':');
    })
    .sort()
    .join('|');
}

export function dietQualityFingerprint(dayKey: number, rows: DietQualityStampedRows): string {
  return CryptoJS.MD5(
    [
      getAppVersion(),
      dayKey,
      stamp(rows.logs, STAMP_COLUMNS.logs),
      stamp(rows.foods, STAMP_COLUMNS.foods),
      stamp(rows.portions, STAMP_COLUMNS.portions),
      stamp(rows.metrics, STAMP_COLUMNS.metrics),
      stamp([rows.user], STAMP_COLUMNS.user),
      stamp([rows.goal], STAMP_COLUMNS.goal),
    ].join('\n')
  ).toString();
}

export async function readCachedDietQuality(
  fingerprint: string
): Promise<DietQualityWeeklyComparison | null> {
  try {
    const stored = await AsyncStorage.getItem(DIET_QUALITY_CACHE);
    const cached = stored ? (JSON.parse(stored) as CachedDietQuality) : null;

    if (cached?.fingerprint !== fingerprint) {
      return null;
    }

    return JSON.parse(await decryptOptionalString(cached.payload)) as DietQualityWeeklyComparison;
  } catch (error) {
    handleError(error, 'dietQualityCache.read', { showSnackbar: false });

    return null;
  }
}

export async function writeCachedDietQuality(
  fingerprint: string,
  comparison: DietQualityWeeklyComparison
): Promise<void> {
  try {
    const payload = await encryptOptionalString(JSON.stringify(comparison));
    const entry: CachedDietQuality = { fingerprint, payload };
    await AsyncStorage.setItem(DIET_QUALITY_CACHE, JSON.stringify(entry));
  } catch (error) {
    handleError(error, 'dietQualityCache.write', { showSnackbar: false });
  }
}
