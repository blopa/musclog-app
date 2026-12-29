import { Q } from '@nozbe/watermelondb';
import { randomUUID } from 'expo-crypto';
import { roundToDecimalPlaces } from 'platework/src/utils/roundDecimal';

import { REPAIR_DESCRIPTORS } from '@/constants/database';
import { commitPrepared } from '@/database/commitPrepared';
import { database } from '@/database/database-instance';
import type ScaleReading from '@/database/models/ScaleReading';
import type UserMetric from '@/database/models/UserMetric';
import { prepareSoftDelete } from '@/database/prepareSoftDelete';
import { type NewMetric, UserMetricService } from '@/database/services/UserMetricService';
import { readWeighInCandidates } from '@/database/services/weighInTwins';
import { MS_PER_SOLAR_DAY } from '@/utils/calendarDate';
import { decryptDatabaseValue, encryptDatabaseValue, getEncryptionKey } from '@/utils/encryption';
import { nutritionRules } from '@/utils/rules/nutrition';
import { type HouseholdCheck, householdCheck, isPurgeDue } from '@/utils/scales/householdGuard';
import { parseLedgerPayload, serializeLedgerPayload } from '@/utils/scales/ledgerPayload';
import {
  type AssessedReading,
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
  metricRowBlocks,
} from '@/utils/scales/weighInMatch';
import { getTimezoneAt } from '@/utils/timezone';

import { withRepair } from './DatabaseRepairService';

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

const WEIGHT_DECIMALS = 3;
const BODY_FAT_DECIMALS = 1;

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

function metricPlains(reading: FinalWeighIn, readingId: string, timezone: string): NewMetric[] {
  const plains: NewMetric[] = [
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

async function decide(
  input: SaveReadingInput,
  assessment: AssessedReading,
  reading: FinalWeighIn
): Promise<{ decision: ReadingDecision; household: HouseholdCheck | null }> {
  const rules = nutritionRules.scale;
  const memoryKey = memoryKeyOf(input.scaleDeviceId, reading);
  const [ledger, metrics, latest] = await Promise.all([
    readLedgerWindow(input.scaleDeviceId, reading, memoryKey),
    readWeighInCandidates('weight', reading.measuredAt),
    UserMetricService.readLatestWeightReadingInWriter(),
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
    household,
  };
}

async function commitReading(input: SaveReadingInput, assessment: AssessedReading, now: number) {
  const reading = finalOf(assessment.reading);
  const readingId = randomUUID();
  const plains = metricPlains(reading, readingId, getTimezoneAt(reading.measuredAt));
  const [encryptedPayload, metricBatch] = await Promise.all([
    encryptDatabaseValue(serializeLedgerPayload(reading)),
    UserMetricService.encryptMetrics(plains),
  ]);
  const ledger = {
    id: readingId,
    deviceId: input.scaleDeviceId,
    reading,
    encryptedPayload,
    now,
  };

  const outcome = await database.write(async () => {
    const { decision, household } = await decide(input, assessment, reading);

    switch (decision.kind) {
      case 'reject':
        return { kind: 'rejected', reason: decision.reason } as const;
      case 'duplicate':
        return { kind: 'duplicate', of: decision.of } as const;
      case 'review':
        await database.batch(prepareLedgerRow({ ...ledger, status: 'pending' }));

        return { kind: 'pending', reason: decision.reason, household } as const;
      case 'save': {
        const metrics = UserMetricService.prepareCreateMetrics(metricBatch);
        await database.batch(...metrics, prepareLedgerRow({ ...ledger, status: 'saved' }));

        return { kind: 'saved', metrics } as const;
      }
    }
  });

  return { outcome, readingId, plains };
}

async function findLedgerRow(readingId: string): Promise<ScaleReading | null> {
  const rows = await database
    .get<ScaleReading>('scale_readings')
    .query(Q.where('id', readingId))
    .fetch();

  return rows[0] ?? null;
}

export class ScaleReadingService {
  static async saveReading(input: SaveReadingInput): Promise<SaveReadingResult> {
    const now = input.now ?? Date.now();
    const assessment = assessReading({
      draft: { ...input.reading, scaleDeviceId: input.scaleDeviceId },
      rules: nutritionRules.scale,
      profile: input.profile,
      saveBodyFat: input.saveBodyFat ?? true,
      now,
    });
    if (assessment.verdict.kind === 'reject') {
      return { kind: 'rejected', reason: assessment.verdict.reason };
    }

    const { outcome, readingId, plains } = await withRepair(REPAIR_DESCRIPTORS.userMetrics, () =>
      commitReading(input, assessment, now)
    );

    if (outcome.kind === 'pending') {
      return { ...outcome, readingId, dropped: assessment.dropped };
    }

    if (outcome.kind !== 'saved') {
      return outcome;
    }

    await UserMetricService.mirrorToHealthPlatform(outcome.metrics, plains);

    return {
      kind: 'saved',
      readingId,
      metricIds: outcome.metrics.map((metric) => metric.id),
      dropped: assessment.dropped,
    };
  }

  static undo(readingId: string, now: number = Date.now()): Promise<UndoResult> {
    return database.write(async () => {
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
    });
  }

  static async confirmPending(readingId: string, now: number = Date.now()): Promise<ConfirmResult> {
    await getEncryptionKey();
    const outcome = await withRepair(REPAIR_DESCRIPTORS.userMetrics, () =>
      database.write(async () => {
        const ledger = await findLedgerRow(readingId);
        if (!ledger || ledger.deletedAt != null || ledger.status !== 'pending') {
          return { confirmed: false, reason: 'notPending' } as const;
        }

        const reading = parseLedgerPayload(await decryptDatabaseValue(ledger.payload));
        if (!reading) {
          return { confirmed: false, reason: 'unreadable' } as const;
        }

        const plains = metricPlains(reading, ledger.id, ledger.timezone);
        const metrics = UserMetricService.prepareCreateMetrics(
          await UserMetricService.encryptMetrics(plains)
        );
        await commitPrepared(database, [ledger], () => [
          ...metrics,
          ledger.prepareUpdate((record) => {
            record.status = 'saved';
            record.updatedAt = now;
          }),
        ]);

        return { confirmed: true, readingId: ledger.id, metrics, plains } as const;
      })
    );

    if (!outcome.confirmed) {
      return outcome;
    }

    await UserMetricService.mirrorToHealthPlatform(outcome.metrics, outcome.plains);

    return {
      confirmed: true,
      readingId: outcome.readingId,
      metricIds: outcome.metrics.map((metric) => metric.id),
    };
  }

  static dismissPending(readingId: string, now: number = Date.now()): Promise<boolean> {
    return database.write(async () => {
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
    });
  }

  static purgeExpired(now: number = Date.now()): Promise<number> {
    const rules = nutritionRules.scale;
    const cutoff = now - rules.household.pendingPurgeDays * MS_PER_SOLAR_DAY;

    return database.write(async () => {
      const candidates = await database
        .get<ScaleReading>('scale_readings')
        .query(Q.where('status', Q.notEq('saved')), Q.where('measured_at', Q.lte(cutoff)))
        .fetch();
      const due = candidates.filter((row) =>
        isPurgeDue({ status: row.status, measuredAt: row.measuredAt }, now, rules)
      );

      await commitPrepared(database, due, () => due.map((row) => row.prepareDestroyPermanently()));

      return due.length;
    });
  }
}
