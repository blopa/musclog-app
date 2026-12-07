import { Q } from '@nozbe/watermelondb';
import convert from 'convert';
import { randomUUID } from 'expo-crypto';

import { commitPrepared } from '@/database/commitPrepared';
import { database } from '@/database/database-instance';
import type ScaleReading from '@/database/models/ScaleReading';
import type UserMetric from '@/database/models/UserMetric';
import { prepareSoftDelete } from '@/database/prepareSoftDelete';
import { UserMetricService } from '@/database/services/UserMetricService';
import { decryptDatabaseValue, encryptDatabaseValue } from '@/utils/encryption';
import { roundToDecimalPlaces } from '@/utils/roundDecimal';
import { nutritionRules } from '@/utils/rules/nutrition';
import { type HouseholdCheck, householdCheck, isPurgeDue } from '@/utils/scales/householdGuard';
import { parseLedgerPayload, serializeLedgerPayload } from '@/utils/scales/ledgerPayload';
import {
  assessReading,
  type BodyFatProfile,
  decideReading,
  type DroppedEntry,
} from '@/utils/scales/readingPolicy';
import type {
  FinalWeighIn,
  ReadingDecision,
  ScaleReadingDraft,
  ScaleReadingStatus,
} from '@/utils/scales/types';
import {
  classifyDuplicate,
  findDuplicateReading,
  findMatchingMetric,
  type LedgerRow,
  ledgerRowBlocks,
  metricQueryRange,
  type MetricRow,
  metricRowBlocks,
} from '@/utils/scales/weighInMatch';
import { getTimezoneAt } from '@/utils/timezone';

type MetricPlain = Parameters<typeof UserMetricService.createMetrics>[0][number];

type PendingReason = Extract<ReadingDecision, { kind: 'review' }>['reason'];

export interface SaveReadingInput {
  scaleDeviceId: string;
  reading: FinalWeighIn;
  profile: BodyFatProfile;
  saveBodyFat?: boolean;
  now?: number;
}

export type SaveReadingResult =
  | { kind: 'saved'; readingId: string; metricIds: string[]; dropped: DroppedEntry[] }
  | {
      kind: 'pending';
      readingId: string;
      reason: PendingReason;
      household: HouseholdCheck | null;
      dropped: DroppedEntry[];
    }
  | { kind: 'duplicate'; of: 'reading' | 'metric' | 'deletedMetric' }
  | { kind: 'rejected'; reason: 'outOfRange' };

export type UndoResult =
  { undone: true; metricIds: string[] } | { undone: false; reason: 'notFound' | 'notSaved' };

export type ConfirmResult =
  | { confirmed: true; readingId: string; metricIds: string[] }
  | { confirmed: false; reason: 'notPending' | 'unreadable' };

const MS_PER_DAY = 86_400_000;

const WEIGHT_DECIMALS = 3;
const BODY_FAT_DECIMALS = 1;

let queue: Promise<unknown> = Promise.resolve();

function serialized<T>(task: () => Promise<T>): Promise<T> {
  const run = queue.then(task, task);
  queue = run.catch(() => undefined);

  return run;
}

function finalOf(draft: ScaleReadingDraft): FinalWeighIn {
  return {
    adapter: draft.adapter,
    measuredAt: draft.measuredAt,
    fromScaleClock: draft.fromScaleClock,
    fromMemory: draft.fromMemory,
    weightKg: draft.weightKg,
    impedanceOhm: draft.impedanceOhm,
    composition: draft.composition,
    userSlot: draft.userSlot,
  };
}

function memoryKeyOf(deviceId: string, reading: FinalWeighIn): string | null {
  return reading.fromMemory ? `${deviceId}:${reading.measuredAt}` : null;
}

function weightKgOf(value: number, unit: string | undefined): number {
  return unit === 'lbs' ? (convert(value, 'lb').to('kg') as number) : value;
}

function metricPlains(reading: FinalWeighIn, readingId: string, timezone: string): MetricPlain[] {
  const plains: MetricPlain[] = [
    {
      type: 'weight',
      value: roundToDecimalPlaces(reading.weightKg, WEIGHT_DECIMALS),
      unit: 'kg',
      date: reading.measuredAt,
      timezone,
      scaleReadingId: readingId,
    },
  ];

  const bodyFat = reading.composition.bodyFat;
  if (bodyFat) {
    plains.push({
      type: 'body_fat',
      value: roundToDecimalPlaces(bodyFat.value, BODY_FAT_DECIMALS),
      unit: '%',
      date: reading.measuredAt,
      timezone,
      scaleReadingId: readingId,
    });
  }

  return plains;
}

function prepareLedgerRow(input: {
  id: string;
  deviceId: string;
  reading: FinalWeighIn;
  encryptedPayload: string;
  status: ScaleReadingStatus;
  now: number;
}) {
  return database.get<ScaleReading>('scale_readings').prepareCreate((record) => {
    record._raw.id = input.id;
    record.bleDeviceId = input.deviceId;
    record.measuredAt = input.reading.measuredAt;
    record.timezone = getTimezoneAt(input.reading.measuredAt);
    record.payload = input.encryptedPayload;
    record.memoryKey = memoryKeyOf(input.deviceId, input.reading);
    record.status = input.status;
    record.createdAt = input.now;
    record.updatedAt = input.now;
    record.deletedAt = null;
  });
}

async function readLedgerWindow(
  deviceId: string,
  reading: FinalWeighIn,
  memoryKey: string | null
): Promise<LedgerRow[]> {
  const windowMs = nutritionRules.scale.duplicate.sameScaleWindowMinutes * 60_000;
  const inWindow = Q.and(
    Q.where('ble_device_id', deviceId),
    Q.where('measured_at', Q.between(reading.measuredAt - windowMs, reading.measuredAt + windowMs))
  );
  const rows = await database
    .get<ScaleReading>('scale_readings')
    .query(memoryKey === null ? inWindow : Q.or(inWindow, Q.where('memory_key', memoryKey)))
    .fetch();

  const decoded = await Promise.all(
    rows.map(async (row) => ({
      row,
      payload: parseLedgerPayload(await decryptDatabaseValue(row.payload)),
    }))
  );

  return decoded.flatMap(({ row, payload }) =>
    payload
      ? [
          {
            id: row.id,
            deviceId: row.bleDeviceId,
            measuredAt: row.measuredAt,
            weightKg: payload.weightKg,
            memoryKey: row.memoryKey,
            deleted: row.deletedAt != null,
            deletedAt: row.deletedAt ?? null,
          },
        ]
      : []
  );
}

async function readWeightWindow(measuredAt: number): Promise<MetricRow[]> {
  const { fromMs, toMs } = metricQueryRange(measuredAt, nutritionRules.scale);
  const rows = await database
    .get<UserMetric>('user_metrics')
    .query(Q.where('type', 'weight'), Q.where('date', Q.between(fromMs, toMs)))
    .fetch();

  return Promise.all(
    rows.map(async (row) => {
      const { value, unit } = await row.getDecrypted();

      return {
        id: row.id,
        measuredAt: row.date,
        value: weightKgOf(value, unit),
        deleted: row.deletedAt != null,
        deletedAt: row.deletedAt ?? null,
        scaleReadingId: row.scaleReadingId ?? null,
      };
    })
  );
}

async function readLatestSavedWeight(): Promise<{ weightKg: number; measuredAt: number } | null> {
  const latest = await UserMetricService.getLatest('weight');
  if (!latest) {
    return null;
  }

  const { value, unit } = await latest.getDecrypted();

  return { weightKg: weightKgOf(value, unit), measuredAt: latest.date };
}

async function decide(
  input: SaveReadingInput,
  now: number
): Promise<{
  decision: ReadingDecision;
  reading: FinalWeighIn;
  dropped: DroppedEntry[];
  household: HouseholdCheck | null;
}> {
  const rules = nutritionRules.scale;
  const assessment = assessReading({
    draft: { ...input.reading, scaleDeviceId: input.scaleDeviceId },
    rules,
    profile: input.profile,
    saveBodyFat: input.saveBodyFat ?? true,
    now,
  });
  const reading = finalOf(assessment.reading);

  if (assessment.verdict.kind === 'reject') {
    return {
      decision: decideReading({ assessment, duplicate: null, household: null }),
      reading,
      dropped: assessment.dropped,
      household: null,
    };
  }

  const memoryKey = memoryKeyOf(input.scaleDeviceId, reading);
  const [ledger, metrics, latest] = await Promise.all([
    readLedgerWindow(input.scaleDeviceId, reading, memoryKey),
    readWeightWindow(reading.measuredAt),
    readLatestSavedWeight(),
  ]);

  const readingMatch = findDuplicateReading(
    {
      deviceId: input.scaleDeviceId,
      measuredAt: reading.measuredAt,
      weightKg: reading.weightKg,
      memoryKey,
      fromMemory: reading.fromMemory,
    },
    ledger.filter((row) =>
      ledgerRowBlocks(
        row,
        { measuredAt: reading.measuredAt, fromMemory: reading.fromMemory },
        rules
      )
    ),
    rules
  );
  const metricMatch = findMatchingMetric(
    { measuredAt: reading.measuredAt, value: reading.weightKg },
    metrics.filter((row) =>
      metricRowBlocks(
        row,
        { measuredAt: reading.measuredAt, fromMemory: reading.fromMemory },
        rules
      )
    ),
    'weight',
    rules
  );
  const household = householdCheck(
    { weightKg: reading.weightKg, measuredAt: reading.measuredAt, latest },
    rules
  );

  return {
    decision: decideReading({
      assessment,
      duplicate: classifyDuplicate(readingMatch, metricMatch),
      household,
    }),
    reading,
    dropped: assessment.dropped,
    household,
  };
}

async function writeOutcome(
  input: SaveReadingInput,
  now: number,
  outcome: Awaited<ReturnType<typeof decide>>
): Promise<SaveReadingResult> {
  const { decision, reading, dropped, household } = outcome;

  if (decision.kind === 'reject') {
    return { kind: 'rejected', reason: decision.reason };
  }

  if (decision.kind === 'duplicate') {
    return { kind: 'duplicate', of: decision.of };
  }

  const readingId = randomUUID();
  const encryptedPayload = await encryptDatabaseValue(serializeLedgerPayload(reading));
  const ledger = {
    id: readingId,
    deviceId: input.scaleDeviceId,
    reading,
    encryptedPayload,
    now,
  };

  if (decision.kind === 'review') {
    await database.write(async () => {
      await database.batch(prepareLedgerRow({ ...ledger, status: 'pending' }));
    });

    return { kind: 'pending', readingId, reason: decision.reason, household, dropped };
  }

  const created = await UserMetricService.createMetrics(
    metricPlains(reading, readingId, getTimezoneAt(reading.measuredAt)),
    {
      alsoCommit: {
        existing: [],
        prepare: () => [prepareLedgerRow({ ...ledger, status: 'saved' })],
      },
    }
  );

  return { kind: 'saved', readingId, metricIds: created.map((metric) => metric.id), dropped };
}

async function findLedgerRow(readingId: string): Promise<ScaleReading | null> {
  const rows = await database
    .get<ScaleReading>('scale_readings')
    .query(Q.where('id', readingId))
    .fetch();

  return rows[0] ?? null;
}

export class ScaleReadingService {
  static saveReading(input: SaveReadingInput): Promise<SaveReadingResult> {
    return serialized(async () => {
      const now = input.now ?? Date.now();

      return writeOutcome(input, now, await decide(input, now));
    });
  }

  static undo(readingId: string, now: number = Date.now()): Promise<UndoResult> {
    return serialized(() =>
      database.write(async () => {
        const ledger = await findLedgerRow(readingId);
        if (!ledger || ledger.deletedAt != null) {
          return { undone: false, reason: 'notFound' } as const;
        }

        if (ledger.status !== 'saved') {
          return { undone: false, reason: 'notSaved' } as const;
        }

        const metrics = await database
          .get<UserMetric>('user_metrics')
          .query(Q.where('scale_reading_id', readingId), Q.where('deleted_at', Q.eq(null)))
          .fetch();

        await commitPrepared(database, [ledger, ...metrics], () => [
          prepareSoftDelete(ledger, now),
          ...metrics.map((metric) => prepareSoftDelete(metric, now)),
        ]);

        return { undone: true, metricIds: metrics.map((metric) => metric.id) } as const;
      })
    );
  }

  static confirmPending(readingId: string, now: number = Date.now()): Promise<ConfirmResult> {
    return serialized(async () => {
      const ledger = await findLedgerRow(readingId);
      if (!ledger || ledger.deletedAt != null || ledger.status !== 'pending') {
        return { confirmed: false, reason: 'notPending' } as const;
      }

      const reading = parseLedgerPayload(await decryptDatabaseValue(ledger.payload));
      if (!reading) {
        return { confirmed: false, reason: 'unreadable' } as const;
      }

      const created = await UserMetricService.createMetrics(
        metricPlains(reading, ledger.id, ledger.timezone),
        {
          alsoCommit: {
            existing: [ledger],
            prepare: () => [
              ledger.prepareUpdate((record) => {
                record.status = 'saved';
                record.updatedAt = now;
              }),
            ],
          },
        }
      );

      return {
        confirmed: true,
        readingId: ledger.id,
        metricIds: created.map((metric) => metric.id),
      } as const;
    });
  }

  static dismissPending(readingId: string, now: number = Date.now()): Promise<boolean> {
    return serialized(() =>
      database.write(async () => {
        const ledger = await findLedgerRow(readingId);
        if (!ledger || ledger.deletedAt != null || ledger.status !== 'pending') {
          return false;
        }

        await commitPrepared(database, [ledger], () => [
          ledger.prepareUpdate((record) => {
            record.status = 'dismissed';
            record.updatedAt = now;
          }),
        ]);

        return true;
      })
    );
  }

  static purgeExpired(now: number = Date.now()): Promise<number> {
    const rules = nutritionRules.scale;
    const cutoff = now - rules.household.pendingPurgeDays * MS_PER_DAY;

    return serialized(() =>
      database.write(async () => {
        const candidates = await database
          .get<ScaleReading>('scale_readings')
          .query(Q.where('status', Q.notEq('saved')), Q.where('measured_at', Q.lte(cutoff)))
          .fetch();
        const due = candidates.filter((row) =>
          isPurgeDue({ status: row.status, measuredAt: row.measuredAt }, now, rules)
        );

        await commitPrepared(database, due, () =>
          due.map((row) => row.prepareDestroyPermanently())
        );

        return due.length;
      })
    );
  }
}
