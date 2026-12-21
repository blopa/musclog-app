import { Q } from '@nozbe/watermelondb';
import { addDays } from 'date-fns';

import { SETTINGS } from '@/constants/settingDefinitions';
import { database } from '@/database/database-instance';
import type UserMetric from '@/database/models/UserMetric';
import { ActivityRepository } from '@/database/repositories/ActivityRepository';
import { SettingsService } from '@/database/services/SettingsService';
import { localDayStartFromUtcMs } from '@/utils/calendarDate';
import { countActiveDays } from '@/utils/comeback/activeDays';
import {
  answerAdaptiveComebackReview,
  confirmExternalAttendance,
  needsComebackReconciliation,
  reconcileComebackWeeks,
  settleGraduatedComeback,
} from '@/utils/comeback/adaptiveComeback';
import type { ComebackFeel, ComebackState } from '@/utils/comeback/comebackState';
import { buildGraduationReport, type GraduationReport } from '@/utils/comeback/graduationReport';
import { calendarWeekBounds } from '@/utils/notificationPolicy';
import { storedWeightToKg } from '@/utils/unitConversion';

export type ComebackProgress = {
  workouts: number;
  foodDays: number;
  minimumDays: number;
  weight: { startKg: number; nowKg: number } | null;
};

const START_WEIGHT_LOOKBACK_DAYS = 14;
const RECENT_WEIGHT_DAYS = 7;

export class ComebackProgressService {
  static async reconcile(
    now: number = Date.now(),
    refreshAttendance = false
  ): Promise<ComebackState> {
    const state = await SettingsService.get(SETTINGS.comebackState);
    const startedAt = state.startedAt;
    const attendance =
      needsComebackReconciliation(state, now, refreshAttendance) && startedAt !== null
        ? await this.attendance(startedAt, now)
        : null;
    const advance = (current: ComebackState) => {
      const reconciled =
        attendance && current.startedAt === startedAt
          ? reconcileComebackWeeks(current, now, attendance.workoutAt, attendance.foodAt)
          : current;
      return settleGraduatedComeback(reconciled, now);
    };

    return advance(state) === state ? state : SettingsService.updateComebackState(advance);
  }

  static async attendance(startedAt: number, now: number) {
    const { workouts, foodAt } = await ActivityRepository.between(startedAt, now);

    return {
      workoutAt: workouts.flatMap((log) => (log.completedAt == null ? [] : [log.completedAt])),
      foodAt,
    };
  }

  static async answerReview(startedAt: number, calendarWeek: number, feel?: ComebackFeel) {
    const now = Date.now();
    await this.reconcile(now, true);
    return SettingsService.updateComebackState((current) =>
      answerAdaptiveComebackReview(current, startedAt, calendarWeek, feel, now)
    );
  }

  static async confirmExternalAttendance(
    startedAt: number,
    calendarWeek: number
  ): Promise<ComebackState> {
    await this.reconcile(Date.now(), true);
    return SettingsService.updateComebackState((state) =>
      confirmExternalAttendance(state, startedAt, calendarWeek)
    );
  }

  static async summarize(
    state: ComebackState,
    now: number = Date.now()
  ): Promise<ComebackProgress> {
    const startedAt = state.startedAt;
    if (startedAt === null) {
      return { workouts: 0, foodDays: 0, minimumDays: 0, weight: null };
    }

    const [workouts, foodAt, weight] = await Promise.all([
      ActivityRepository.countWorkoutsBetween(startedAt, now),
      ActivityRepository.foodAtBetween(startedAt, now),
      this.weightChange(startedAt, now),
    ]);
    const foodDays = new Set(foodAt.map(localDayStartFromUtcMs)).size;
    const minimumDays = state.minimumDays.filter(
      (day) => new Date(`${day}T00:00:00`).getTime() >= startedAt
    ).length;

    return { workouts, foodDays, minimumDays, weight };
  }

  static async graduationReport(state: ComebackState, now = Date.now()): Promise<GraduationReport> {
    if (state.startedAt === null) {
      return buildGraduationReport(state, [], 0, now);
    }

    const { workouts, foodAt } = await ActivityRepository.between(
      state.startedAt,
      state.endedAt ?? now
    );
    const foodDays = new Set(foodAt.map(localDayStartFromUtcMs)).size;
    return buildGraduationReport(state, workouts, foodDays, now);
  }

  static async activeDaysThisWeek(state: ComebackState, now: number = Date.now()): Promise<number> {
    const week = calendarWeekBounds(new Date(now));
    const weekStart = week.start.getTime();
    const weekEnd = week.end.getTime();
    const { workouts, foodAt } = await ActivityRepository.between(weekStart, weekEnd);

    return countActiveDays({
      workoutAt: workouts.map((log) => log.completedAt ?? 0),
      foodDayAt: foodAt.map(localDayStartFromUtcMs),
      minimumDays: state.minimumDays,
      weekStart,
      weekEnd,
    });
  }

  private static async weightChange(
    startedAt: number,
    now: number
  ): Promise<ComebackProgress['weight']> {
    const rows = await database
      .get<UserMetric>('user_metrics')
      .query(
        Q.where('type', 'weight'),
        Q.where('deleted_at', Q.eq(null)),
        Q.where('date', Q.gte(addDays(new Date(startedAt), -START_WEIGHT_LOOKBACK_DAYS).getTime())),
        Q.sortBy('date', Q.asc)
      )
      .fetch();
    if (rows.length === 0) {
      return null;
    }

    const kg = async (row: UserMetric) => {
      const value = await row.getDecrypted();

      return storedWeightToKg(value.value, value.unit);
    };

    const start = rows[0];
    const recentFrom = addDays(new Date(now), -RECENT_WEIGHT_DAYS).getTime();
    const recent = rows.filter((row) => row.date >= recentFrom);
    const nowRows = recent.length > 0 ? recent : [rows[rows.length - 1]];
    const startKg = await kg(start);
    const nowKg =
      (await Promise.all(nowRows.map(kg))).reduce((sum, value) => sum + value, 0) / nowRows.length;

    return { startKg, nowKg };
  }
}
