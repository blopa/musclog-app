import { Q, type Query } from '@nozbe/watermelondb';
import { z } from 'zod';

import { decryptCyclePayload } from '@/database/cyclePayload';
import { database } from '@/database/database-instance';
import type CycleContext from '@/database/models/CycleContext';
import type CycleDayLog from '@/database/models/CycleDayLog';
import type CyclePeriod from '@/database/models/CyclePeriod';
import MenstrualCycle from '@/database/models/MenstrualCycle';
import { localDayStartOfRecordedDay } from '@/utils/calendarDate';
import type {
  CycleConfig,
  CycleContextDto,
  CycleDayLogDto,
  CycleObservations,
  CyclePeriodDto,
} from '@/utils/cycle/types';
import { CONTRACEPTION_METHOD_KEYS, CYCLE_LIFE_STAGES } from '@/utils/cycle/types';
import { getTimezoneAt } from '@/utils/timezone';

export const DEFAULT_CYCLE_CONFIG: CycleConfig = {
  fallbackCycleLength: 28,
  fallbackPeriodDuration: 5,
};

export type PeriodPayload = Omit<CyclePeriodDto, 'id' | 'cycleId'>;
export type DayLogPayload = Omit<CycleDayLogDto, 'id'>;
export type ContextPayload = Omit<CycleContextDto, 'id' | 'cycleId'>;

const periodPayloadSchema = z.object({
  startDate: z.number().finite(),
  endDate: z.number().finite().nullable().optional(),
  endKind: z.enum(['open', 'logged', 'estimated', 'unknown']).optional(),
  timezone: z.string().optional(),
  excludedFromStats: z.boolean().optional(),
  confirmedLongCycle: z.boolean().optional(),
  note: z.string().optional(),
});
const dayLogPayloadSchema = z.object({
  date: z.number().finite(),
  timezone: z.string().optional(),
  bleeding: z
    .enum(['none', 'spotting', 'light', 'medium', 'heavy', 'very_heavy'])
    .nullable()
    .optional(),
  symptoms: z
    .array(
      z.object({
        key: z.string(),
        severity: z
          .union([z.literal(1), z.literal(2), z.literal(3)])
          .nullable()
          .optional(),
      })
    )
    .optional(),
  noSymptoms: z.boolean().optional(),
  pain: z.number().finite().nullable().optional(),
  energy: z.number().finite().nullable().optional(),
  note: z.string().optional(),
  observations: z.record(z.string(), z.unknown()).optional(),
});
const contextPayloadSchema = z.object({
  effectiveFrom: z.number().finite(),
  timezone: z.string().optional(),
  lifeStage: z.enum(CYCLE_LIFE_STAGES),
  contraception: z.enum(CONTRACEPTION_METHOD_KEYS),
  note: z.string().optional(),
});

type CachedDto = { payload: string; updatedAt: number; zone: string; dto: Promise<unknown> };

const dtoCache = new Map<string, CachedDto>();

function viewerZoneKey(): string {
  return `${Intl.DateTimeFormat().resolvedOptions().timeZone}|${new Date().getTimezoneOffset()}`;
}

function anchoredDay(
  ms: number,
  recordedTimezone: string | undefined
): { ms: number; timezone: string } {
  const anchored = localDayStartOfRecordedDay(ms, recordedTimezone);

  return {
    ms: anchored,
    timezone: anchored === ms ? (recordedTimezone ?? '') : getTimezoneAt(anchored),
  };
}

function decryptCached<S extends z.ZodTypeAny, D>(
  record: { id: string; updatedAt: number; payload: string },
  schema: S,
  build: (payload: z.infer<S>) => D
): Promise<D | null> {
  const { id, payload, updatedAt } = record;
  const zone = viewerZoneKey();
  const cached = dtoCache.get(id);
  if (
    cached &&
    cached.payload === payload &&
    cached.updatedAt === updatedAt &&
    cached.zone === zone
  ) {
    return cached.dto as Promise<D | null>;
  }

  const entry: CachedDto = {
    payload,
    updatedAt,
    zone,
    dto: Promise.resolve(null),
  };

  const evictIfCurrent = () => {
    if (dtoCache.get(id) === entry) {
      dtoCache.delete(id);
    }
  };

  const dto = decryptCyclePayload<object>(payload).then(
    (decrypted) => {
      if (decrypted == null) {
        evictIfCurrent();
        return null;
      }

      const parsed = schema.safeParse(decrypted);
      return parsed.success ? build(parsed.data) : null;
    },
    (err) => {
      evictIfCurrent();
      throw err;
    }
  );
  entry.dto = dto;
  dtoCache.set(id, entry);

  return dto;
}

export function clearCycleDtoCache(): void {
  dtoCache.clear();
}

export function toPeriodDto(record: CyclePeriod): Promise<CyclePeriodDto | null> {
  const { id, cycleId } = record;

  return decryptCached(record, periodPayloadSchema, (p): CyclePeriodDto => {
    const start = anchoredDay(p.startDate, p.timezone);
    const end = p.endDate == null ? null : anchoredDay(p.endDate, p.timezone);
    const endDate = end?.ms ?? null;
    const moved = start.ms !== p.startDate || (end != null && end.ms !== p.endDate);

    return {
      id,
      cycleId,
      startDate: start.ms,
      endDate,
      endKind: p.endKind ?? (endDate == null ? 'open' : 'logged'),
      timezone: moved ? start.timezone : (p.timezone ?? ''),
      excludedFromStats: p.excludedFromStats === true,
      ...(p.confirmedLongCycle != null ? { confirmedLongCycle: p.confirmedLongCycle } : {}),
      note: p.note ?? '',
    };
  });
}

export function toDayLogDto(record: CycleDayLog): Promise<CycleDayLogDto | null> {
  const { id } = record;

  return decryptCached(record, dayLogPayloadSchema, (p): CycleDayLogDto => {
    const day = anchoredDay(p.date, p.timezone);

    return {
      id,
      date: day.ms,
      timezone: day.timezone,
      bleeding: p.bleeding ?? null,
      symptoms: (p.symptoms ?? []).map((s) => ({ key: s.key, severity: s.severity ?? null })),
      noSymptoms: p.noSymptoms === true,
      pain: p.pain ?? null,
      energy: p.energy ?? null,
      note: p.note ?? '',
      ...(p.observations ? { observations: p.observations as CycleObservations } : {}),
    };
  });
}

export function toContextDto(record: CycleContext): Promise<CycleContextDto | null> {
  const { id, cycleId } = record;

  return decryptCached(record, contextPayloadSchema, (p): CycleContextDto => {
    const day = anchoredDay(p.effectiveFrom, p.timezone);

    return {
      id,
      cycleId,
      effectiveFrom: day.ms,
      timezone: day.timezone,
      lifeStage: p.lifeStage,
      contraception: p.contraception,
      note: p.note ?? '',
    };
  });
}

async function mapDtos<R, T extends object>(
  records: R[],
  map: (record: R) => Promise<T | null>
): Promise<T[]> {
  const dtos: (T | null)[] = await Promise.all(records.map(map));

  return dtos.filter((dto): dto is T => dto != null);
}

export const readPeriods = (records: CyclePeriod[]) => mapDtos(records, toPeriodDto);
export const readDayLogs = (records: CycleDayLog[]) => mapDtos(records, toDayLogDto);
export const readContexts = (records: CycleContext[]) => mapDtos(records, toContextDto);

export async function readCycleConfig(cycle: MenstrualCycle | null): Promise<CycleConfig> {
  const parsed = await decryptCyclePayload<Partial<CycleConfig>>(cycle?.config);

  return {
    ...parsed,
    fallbackCycleLength: parsed?.fallbackCycleLength ?? DEFAULT_CYCLE_CONFIG.fallbackCycleLength,
    fallbackPeriodDuration:
      parsed?.fallbackPeriodDuration ?? DEFAULT_CYCLE_CONFIG.fallbackPeriodDuration,
  };
}

const live = Q.where('deleted_at', Q.eq(null));

export class CycleRepository {
  static cycles(): Query<MenstrualCycle> {
    return database
      .get<MenstrualCycle>('menstrual_cycles')
      .query(live, Q.sortBy('created_at', Q.desc));
  }

  static periods(cycleId: string): Query<CyclePeriod> {
    return database.get<CyclePeriod>('cycle_periods').query(Q.where('cycle_id', cycleId), live);
  }

  static allPeriods(): Query<CyclePeriod> {
    return database.get<CyclePeriod>('cycle_periods').query(live);
  }

  static dayLogs(): Query<CycleDayLog> {
    return database.get<CycleDayLog>('cycle_day_logs').query(live);
  }

  static contexts(cycleId: string): Query<CycleContext> {
    return database.get<CycleContext>('cycle_contexts').query(Q.where('cycle_id', cycleId), live);
  }
}
