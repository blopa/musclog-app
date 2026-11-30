import { Q } from '@nozbe/watermelondb';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { MACRO_STREAK_STATE } from '@/constants/misc';
import { database } from '@/database/database-instance';
import { dayRangeClauses } from '@/database/dayKeyQuery';
import FastedDay from '@/database/models/FastedDay';
import {
  consumedDateTimeOnDay,
  type DayKeyRange,
  dayKeyRange,
  dayKeyRangeForLocalDate,
  utcDayKeyFromLocalDate,
  utcNormalizedDayKey,
} from '@/utils/calendarDate';

export class FastedDayRepository {
  private static async fetchRowsForDay(date: Date): Promise<FastedDay[]> {
    const range = dayKeyRangeForLocalDate(date);
    const raw = await database
      .get<FastedDay>('fasted_days')
      .query(...dayRangeClauses(range))
      .fetch();
    return range.filterRecords(raw);
  }

  private static async bustStreakCache(): Promise<void> {
    try {
      await AsyncStorage.removeItem(MACRO_STREAK_STATE);
    } catch {}
  }

  static async isFasted(date: Date): Promise<boolean> {
    const rows = await this.fetchRowsForDay(date);
    return rows.some((row) => row.deletedAt == null);
  }

  static async markFasted(date: Date): Promise<void> {
    const { timestamp, timezone } = consumedDateTimeOnDay(date);
    let shouldBustCache = false;

    await database.write(async () => {
      const rows = await this.fetchRowsForDay(date);
      const active = rows.filter((row) => row.deletedAt == null);
      const now = Date.now();

      if (active.length > 0) {
        const [, ...duplicates] = active;
        if (duplicates.length > 0) {
          await database.batch(
            ...duplicates.map((row) =>
              row.prepareUpdate((record) => {
                record.deletedAt = now;
                record.updatedAt = now;
              })
            )
          );
        }

        shouldBustCache = true;
        return;
      }

      const deleted = rows.find((row) => row.deletedAt != null);
      if (deleted) {
        await database.batch(
          deleted.prepareUpdate((row) => {
            row.date = timestamp;
            row.timezone = timezone;
            row.deletedAt = null;
            row.updatedAt = now;
          })
        );
        shouldBustCache = true;
        return;
      }

      await database.batch(
        database.get<FastedDay>('fasted_days').prepareCreate((row) => {
          row.date = timestamp;
          row.timezone = timezone;
          row.createdAt = now;
          row.updatedAt = now;
          row.deletedAt = null;
        })
      );
      shouldBustCache = true;
    });

    if (shouldBustCache) {
      await this.bustStreakCache();
    }
  }

  static async unmarkFasted(date: Date): Promise<void> {
    let shouldBustCache = false;

    await database.write(async () => {
      const rows = await this.fetchRowsForDay(date);
      const active = rows.filter((row) => row.deletedAt == null);
      if (active.length === 0) {
        return;
      }

      const now = Date.now();
      await database.batch(
        ...active.map((row) =>
          row.prepareUpdate((r) => {
            r.deletedAt = now;
            r.updatedAt = now;
          })
        )
      );
      shouldBustCache = true;
    });

    if (shouldBustCache) {
      await this.bustStreakCache();
    }
  }

  static async getFastedDayKeysForRange(range: DayKeyRange): Promise<Set<number>> {
    const raw = await database
      .get<FastedDay>('fasted_days')
      .query(Q.where('deleted_at', Q.eq(null)), ...dayRangeClauses(range))
      .fetch();

    return new Set(
      range.filterRecords(raw).map((row) => utcNormalizedDayKey(row.date, row.timezone))
    );
  }

  static async getFastedDayKeys(startDate: Date, endDate: Date): Promise<Set<number>> {
    return this.getFastedDayKeysForRange(
      dayKeyRange(utcDayKeyFromLocalDate(startDate), utcDayKeyFromLocalDate(endDate))
    );
  }

  static async getAllFastedDayKeys(): Promise<Set<number>> {
    const rows = await database
      .get<FastedDay>('fasted_days')
      .query(Q.where('deleted_at', Q.eq(null)))
      .fetch();

    return new Set(rows.map((row) => utcNormalizedDayKey(row.date, row.timezone)));
  }
}
