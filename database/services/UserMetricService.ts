import { Q } from '@nozbe/watermelondb';
import convert, { type Unit } from 'convert';
import { Platform } from 'react-native';

import { REPAIR_DESCRIPTORS } from '@/constants/database';
import { database } from '@/database/database-instance';
import { dayRangeClauses } from '@/database/dayKeyQuery';
import { encryptUserMetricFields } from '@/database/encryptionHelpers';
import UserMetric, { type UserMetricType } from '@/database/models/UserMetric';
import { writeUserMetricToHealthConnect } from '@/services/healthConnectFitness';
import {
  dayKeyRange,
  MS_PER_SOLAR_DAY,
  TIMEZONE_QUERY_BUFFER_MS,
  utcNormalizedDayKey,
} from '@/utils/calendarDate';
import { handleError } from '@/utils/handleError';
import { ianaZoneToTimezoneAt, isTimezoneOffset } from '@/utils/timezone';
import { storedWeightToKg } from '@/utils/unitConversion';

import { withRepair } from './DatabaseRepairService';

const MAX_KEY_BELOW_DATE_MS = MS_PER_SOLAR_DAY + TIMEZONE_QUERY_BUFFER_MS;

export type NewMetric = {
  type: UserMetricType | string;
  value: number;
  unit?: string;
  note?: string;
  date: number;
  timezone: string;
  externalId?: string;
  supplementId?: string;
  scaleReadingId?: string;
};

export type EncryptedMetricBatch = {
  plains: readonly NewMetric[];
  fields: { value: string; unit: string }[];
};

async function queryLatest(type: UserMetricType | string): Promise<UserMetric | null> {
  const metrics = await database
    .get<UserMetric>('user_metrics')
    .query(
      Q.where('type', type),
      Q.where('deleted_at', Q.eq(null)),
      Q.sortBy('date', Q.desc),
      Q.sortBy('updated_at', Q.desc),
      Q.take(1)
    )
    .fetch();

  return metrics[0] ?? null;
}

async function toWeightReading(
  metric: UserMetric | null
): Promise<{ weightKg: number; measuredAt: number } | null> {
  if (!metric) {
    return null;
  }

  const { value, unit } = await metric.getDecrypted();

  return { weightKg: storedWeightToKg(value, unit), measuredAt: metric.date };
}

export class UserMetricService {
  static async readLatestWeightReadingInWriter() {
    return toWeightReading(await queryLatest('weight'));
  }

  static async getLatestWeightKg(): Promise<number | null> {
    const reading = await toWeightReading(await UserMetricService.getLatest('weight'));

    return reading?.weightKg ?? null;
  }

  static async getLatestHeightCm(): Promise<number | null> {
    const heightMetric = await UserMetricService.getLatest('height');
    if (!heightMetric) {
      return null;
    }

    const { value, unit } = await heightMetric.getDecrypted();
    return unit === 'in' || unit === 'ft'
      ? (convert(value, unit as Unit).to('cm') as number)
      : value;
  }

  static async getUserBodyWeightKgForVolume(): Promise<number> {
    return (await UserMetricService.getLatestWeightKg()) ?? 0;
  }

  static async getMetricById(id: string): Promise<UserMetric | null> {
    try {
      const metric = await database.get<UserMetric>('user_metrics').find(id);
      return metric.deletedAt != null ? null : metric;
    } catch {
      return null;
    }
  }

  static async getLatest(type: UserMetricType | string): Promise<UserMetric | null> {
    return withRepair(REPAIR_DESCRIPTORS.userMetrics, () => queryLatest(type));
  }

  /** The stored metric a Health record was imported as (or saved as), if any. */
  static async findByExternalId(externalId: string): Promise<UserMetric | null> {
    const [metric] = await database
      .get<UserMetric>('user_metrics')
      .query(Q.where('external_id', externalId), Q.where('deleted_at', Q.eq(null)), Q.take(1))
      .fetch();

    return metric ?? null;
  }

  static async getLatestOnOrBefore(
    type: UserMetricType | string,
    maxDate: number
  ): Promise<UserMetric | null> {
    const maxKey = utcNormalizedDayKey(maxDate, null);

    const [anchor] = await database
      .get<UserMetric>('user_metrics')
      .query(
        Q.where('type', type),
        Q.where('deleted_at', Q.eq(null)),
        Q.where('date', Q.lte(maxKey - TIMEZONE_QUERY_BUFFER_MS)),
        Q.sortBy('date', Q.desc),
        Q.sortBy('updated_at', Q.desc),
        Q.take(1)
      )
      .fetch();

    const candidateClauses = [
      Q.where('type', type),
      Q.where('deleted_at', Q.eq(null)),
      Q.where('date', Q.lte(maxKey + MAX_KEY_BELOW_DATE_MS)),
    ];
    if (anchor) {
      candidateClauses.push(
        Q.where('date', Q.gt(anchor.date - MAX_KEY_BELOW_DATE_MS - TIMEZONE_QUERY_BUFFER_MS))
      );
    }

    const candidates = await database
      .get<UserMetric>('user_metrics')
      .query(...candidateClauses)
      .fetch();

    let best: UserMetric | null = null;
    let bestKey = -Infinity;
    for (const metric of candidates) {
      const key = utcNormalizedDayKey(metric.date, metric.timezone);
      if (key > maxKey) {
        continue;
      }

      if (
        key > bestKey ||
        (key === bestKey && best !== null && metric.updatedAt > best.updatedAt)
      ) {
        best = metric;
        bestKey = key;
      }
    }

    return best;
  }

  static async getMetricsHistory(
    type?: UserMetricType | string,
    dateRange?: { startDate: number; endDate: number },
    limit?: number,
    offset?: number
  ): Promise<UserMetric[]> {
    return withRepair(REPAIR_DESCRIPTORS.userMetrics, async () => {
      let query = database
        .get<UserMetric>('user_metrics')
        .query(
          Q.where('deleted_at', Q.eq(null)),
          Q.sortBy('date', Q.desc),
          Q.sortBy('updated_at', Q.desc)
        );

      if (type) {
        query = query.extend(Q.where('type', type));
      }

      const range = dateRange
        ? dayKeyRange(
            utcNormalizedDayKey(dateRange.startDate, null),
            utcNormalizedDayKey(dateRange.endDate, null)
          )
        : null;

      if (range) {
        query = query.extend(...dayRangeClauses(range));
      } else if (limit !== undefined && limit > 0) {
        query =
          offset && offset > 0
            ? query.extend(Q.skip(offset), Q.take(limit))
            : query.extend(Q.take(limit));
      }

      const raw = await query.fetch();

      if (range) {
        const filtered = range.filterRecords(raw);

        if (limit !== undefined && limit > 0) {
          const start = offset && offset > 0 ? offset : 0;
          return filtered.slice(start, start + limit);
        }

        return filtered;
      }

      return raw;
    });
  }

  static async createMetric(plain: NewMetric): Promise<UserMetric> {
    const [metric] = await this.createMetrics([plain]);
    return metric;
  }

  static async createMetrics(plains: readonly NewMetric[]): Promise<UserMetric[]> {
    if (plains.length === 0) {
      return [];
    }

    const metrics = await withRepair(REPAIR_DESCRIPTORS.userMetrics, async () => {
      const batch = await UserMetricService.encryptMetrics(plains);

      return database.write(async () => {
        const records = UserMetricService.prepareCreateMetrics(batch);
        await database.batch(...records);

        for (const [index, record] of records.entries()) {
          const noteText = plains[index].note?.trim();
          if (noteText) {
            await record.setNote(noteText);
          }
        }

        return records;
      });
    });

    await UserMetricService.mirrorToHealthPlatform(metrics, plains);

    return metrics;
  }

  static async encryptMetrics(plains: readonly NewMetric[]): Promise<EncryptedMetricBatch> {
    const fields = await Promise.all(
      plains.map((plain) =>
        encryptUserMetricFields({ value: plain.value, unit: plain.unit, date: plain.date })
      )
    );

    return { plains, fields };
  }

  static prepareCreateMetrics({ plains, fields }: EncryptedMetricBatch): UserMetric[] {
    const now = Date.now();

    return plains.map((plain, index) =>
      database.get<UserMetric>('user_metrics').prepareCreate((record) => {
        record.type = plain.type as UserMetricType;
        record.externalId = plain.externalId;
        record.supplementId = plain.supplementId;
        record.scaleReadingId = plain.scaleReadingId;
        record.valueRaw = fields[index].value;
        record.unitRaw = fields[index].unit;
        record.date = plain.date;
        record.timezone = plain.timezone;
        record.createdAt = now;
        record.updatedAt = now;
      })
    );
  }

  static async mirrorToHealthPlatform(
    metrics: readonly UserMetric[],
    plains: readonly NewMetric[]
  ): Promise<void> {
    if (Platform.OS !== 'android' && Platform.OS !== 'ios') {
      return;
    }

    for (const [index, metric] of metrics.entries()) {
      const plain = plains[index];
      if (plain.externalId) {
        continue;
      }

      const hcId = await writeUserMetricToHealthConnect({
        metricId: metric.id,
        type: plain.type,
        value: plain.value,
        date: plain.date,
        recording: plain.scaleReadingId ? 'scale' : undefined,
      }).catch((err) => {
        handleError(err, 'UserMetricService.createMetrics.healthConnect');
      });

      if (hcId) {
        await database.write(async () => {
          await metric.update((record) => {
            record.externalId = hcId;
          });
        });
      }
    }
  }

  static async updateMetric(
    id: string,
    updates: {
      value?: number;
      unit?: string;
      note?: string;
      date?: number;
      timezone?: string;
      type?: UserMetricType | string;
    }
  ): Promise<UserMetric> {
    const metric = await database.get<UserMetric>('user_metrics').find(id);

    if (metric.deletedAt) {
      throw new Error('Cannot update deleted metric');
    }

    const decrypted = await metric.getDecrypted();
    const valueToWrite = updates.value ?? decrypted.value;
    const encrypted =
      updates.value !== undefined || updates.unit !== undefined
        ? await encryptUserMetricFields({
            value: valueToWrite,
            unit: updates.unit ?? decrypted.unit,
            date: updates.date ?? metric.date,
          })
        : null;

    await database.write(async () => {
      await metric.update((record) => {
        if (encrypted) {
          record.valueRaw = encrypted.value;
          record.unitRaw = encrypted.unit;
        }

        if (updates.date !== undefined) {
          record.date = updates.date;
        }

        if (updates.timezone !== undefined) {
          record.timezone = updates.timezone;
        }

        if (updates.type !== undefined) {
          record.type = updates.type as UserMetricType;
        }

        record.updatedAt = Date.now();
      });

      if (updates.note !== undefined) {
        await metric.setNote(updates.note);
      }
    });

    return metric;
  }

  static async deleteMetric(id: string): Promise<void> {
    const metric = await database.get<UserMetric>('user_metrics').find(id);
    // markAsDeleted is a @writer method, so it already manages its own write transaction
    await metric.markAsDeleted();
  }

  static async backfillTimezoneOffsets(): Promise<void> {
    const metrics = await database
      .get<UserMetric>('user_metrics')
      .query(
        Q.or(
          Q.where('timezone', Q.like('%/%')),
          Q.where('timezone', 'UTC'),
          Q.where('timezone', 'GMT')
        )
      )
      .fetch();

    const updates = metrics
      .map((metric) => {
        const current = metric.timezone;
        if (!current || isTimezoneOffset(current)) {
          return null;
        }

        const offset = ianaZoneToTimezoneAt(current, new Date(metric.date));
        return offset && offset !== current ? { metric, offset } : null;
      })
      .filter((update): update is { metric: UserMetric; offset: string } => update !== null);

    if (updates.length === 0) {
      return;
    }

    const now = Date.now();
    await database.write(async () => {
      await database.batch(
        ...updates.map(({ metric, offset }) =>
          metric.prepareUpdate((record) => {
            record.timezone = offset;
            record.updatedAt = now;
          })
        )
      );
    });
  }
}
