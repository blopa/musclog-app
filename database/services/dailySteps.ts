import { Q } from '@nozbe/watermelondb';

import { commitPrepared } from '@/database/commitPrepared';
import { database } from '@/database/database-instance';
import { decryptNumber, encryptUserMetricFields } from '@/database/encryptionHelpers';
import type UserMetric from '@/database/models/UserMetric';
import { HealthDataTransformer, MetricType } from '@/services/healthDataTransform';
import { localDayStartMs } from '@/utils/calendarDate';

export type DailyStepsBucket = { startTime: number; steps: number };
export type DailyStepsCounts = { totalRead: number; written: number; updated: number };

// Finish asynchronous encryption before preparing any cached WatermelonDB records.
async function encryptChangedDays(
  stepsByDay: ReadonlyMap<number, number>,
  existing: UserMetric[],
  keepsLargerPastDays: boolean
) {
  const existingByDay = new Map(existing.map((metric) => [metric.date, metric]));
  const today = localDayStartMs(new Date());
  const changes = [];
  for (const [day, steps] of stepsByDay) {
    const current = existingByDay.get(day);
    const stored = current ? await decryptNumber(current.valueRaw) : null;
    const isAnotherPhonesTotal =
      keepsLargerPastDays && stored !== null && stored > steps && day < today;

    if (stored === steps || isAnotherPhonesTotal) {
      continue;
    }

    const transformed = HealthDataTransformer.transformSteps(steps, day);
    const encrypted = await encryptUserMetricFields(transformed);
    changes.push({ day, current, encrypted, timezone: transformed.timezone });
  }

  return changes;
}

export async function saveDailySteps(
  { startTime, endTime }: { startTime: number; endTime: number },
  buckets: readonly DailyStepsBucket[],
  { keepsLargerPastDays }: { keepsLargerPastDays: boolean }
): Promise<DailyStepsCounts> {
  const stepsByDay = new Map<number, number>();
  for (const bucket of buckets) {
    const day = localDayStartMs(new Date(bucket.startTime));
    // A partial first day must never replace a complete day's total.
    if (day >= startTime && bucket.startTime < endTime) {
      stepsByDay.set(day, bucket.steps);
    }
  }

  const counts = { totalRead: stepsByDay.size, written: 0, updated: 0 };
  if (!stepsByDay.size) {
    return counts;
  }

  // Home and a full sync can finish their native reads together. Check for rows inside the writer.
  await database.write(async () => {
    const metrics = database.get<UserMetric>('user_metrics');
    const existing = await metrics
      .query(
        Q.where('type', MetricType.STEPS),
        Q.where('deleted_at', Q.eq(null)),
        Q.where('date', Q.gte(startTime)),
        Q.where('date', Q.lt(endTime))
      )
      .fetch();
    const changes = await encryptChangedDays(stepsByDay, existing, keepsLargerPastDays);
    const now = Date.now();
    await commitPrepared(database, existing, () =>
      changes.map(({ day, current, encrypted, timezone }) => {
        if (current) {
          counts.updated++;
          return current.prepareUpdate((metric) => {
            metric.valueRaw = encrypted.value;
            metric.unitRaw = encrypted.unit;
            metric.updatedAt = now;
          });
        }

        counts.written++;
        return metrics.prepareCreate((metric) => {
          metric.type = MetricType.STEPS;
          metric.valueRaw = encrypted.value;
          metric.unitRaw = encrypted.unit;
          metric.date = day;
          metric.timezone = timezone;
          metric.createdAt = now;
          metric.updatedAt = now;
        });
      })
    );
  });

  return counts;
}
