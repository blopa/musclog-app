import { Q } from '@nozbe/watermelondb';
import convert from 'convert';

import { database } from '@/database/database-instance';
import type UserMetric from '@/database/models/UserMetric';
import { nutritionRules } from '@/utils/rules/nutrition';
import {
  findMatchingMetric,
  matchKindOf,
  metricQueryRange,
  type MetricRow,
} from '@/utils/scales/weighInMatch';

export function metricValueKg(value: number, unit: string | undefined): number {
  return unit === 'lbs' ? (convert(value, 'lb').to('kg') as number) : value;
}

export async function readWeighInCandidates(
  type: string,
  measuredAt: number
): Promise<MetricRow[]> {
  const { fromMs, toMs } = metricQueryRange(measuredAt, nutritionRules.scale);
  const rows = await database
    .get<UserMetric>('user_metrics')
    .query(Q.where('type', type), Q.where('date', Q.between(fromMs, toMs)))
    .fetch();

  return Promise.all(
    rows.map(async (row) => {
      const { value, unit } = await row.getDecrypted();

      return {
        id: row.id,
        measuredAt: row.date,
        value: metricValueKg(value, unit),
        deleted: row.deletedAt != null,
        deletedAt: row.deletedAt ?? null,
        scaleReadingId: row.scaleReadingId ?? null,
      };
    })
  );
}

export async function hasWeighInTwin(
  type: string,
  measuredAt: number,
  value: number
): Promise<boolean> {
  const kind = matchKindOf(type);
  if (!kind) {
    return false;
  }

  const candidates = await readWeighInCandidates(type, measuredAt);

  return findMatchingMetric({ measuredAt, value }, candidates, kind, nutritionRules.scale) !== null;
}
