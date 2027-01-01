import { SETTINGS } from '@/constants/settingDefinitions';
import { database } from '@/database/database-instance';
import type WorkoutLog from '@/database/models/WorkoutLog';
import type WorkoutLogExercise from '@/database/models/WorkoutLogExercise';
import { writeWorkoutToHealthConnect } from '@/services/healthConnectWorkout';
import { type CardioActivity, estimateCardioKcal, isCardioActivity } from '@/utils/cardioEnergy';
import { appExerciseId } from '@/utils/exerciseImage';
import { handleError } from '@/utils/handleError';
import { getTimezoneAt } from '@/utils/timezone';

import { SettingsService } from './SettingsService';
import { UserMetricService } from './UserMetricService';

export const CARDIO_CATALOGUE_SLUGS = {
  outdoor: { walk: 'Trail_Running_Walking', run: 'Trail_Running_Walking' },
  treadmill: { walk: 'Walking_Treadmill', run: 'Running_Treadmill' },
} as const;
const MAX_CARDIO_DURATION_S = 24 * 60 * 60;

export interface CardioSessionInput {
  activity: CardioActivity;
  distanceM: number;
  durationS: number;
  endedAt: number;
  workoutName: string;
  treadmill?: boolean;
  caloriesOverride?: number;
  /**
   * The per-session switch: `false` keeps this session out of Health Connect / Apple Health, `true`
   * writes it even when the "Export workouts" category is off, and leaving it out follows that
   * category setting.
   */
  exportToHealth?: boolean;
}

export class CardioLogService {
  static async logCardioSession(input: CardioSessionInput): Promise<WorkoutLog> {
    const { activity, distanceM, durationS, endedAt, workoutName } = input;
    if (!isCardioActivity(activity)) {
      throw new Error(`Unsupported cardio activity: ${String(activity)}`);
    }

    if (!Number.isFinite(distanceM) || distanceM <= 0) {
      throw new Error('A cardio log needs a distance greater than zero');
    }

    if (!Number.isFinite(durationS) || durationS <= 0 || durationS > MAX_CARDIO_DURATION_S) {
      throw new Error('A cardio log needs a duration between a second and 24 hours');
    }

    const bodyMassKg = await UserMetricService.getUserBodyWeightKgForVolume();
    const caloriesBurned = estimateCardioKcal({
      activity,
      distanceM,
      durationS,
      bodyMassKg,
      caloriesOverride: input.caloriesOverride,
    });
    const startedAt = endedAt - Math.round(durationS * 1000);
    const exerciseId = appExerciseId(
      CARDIO_CATALOGUE_SLUGS[input.treadmill ? 'treadmill' : 'outdoor'][activity]
    );

    const workoutLog = await database.write(async () => {
      const now = Date.now();
      const logs = database.get<WorkoutLog>('workout_logs');
      const log = logs.prepareCreate((record) => {
        record.workoutName = workoutName;
        record.templateId = undefined;
        record.type = 'cardio';
        record.activity = activity;
        record.distanceM = distanceM;
        record.startedAt = startedAt;
        record.completedAt = endedAt;
        record.timezone = getTimezoneAt(startedAt);
        record.totalVolume = 0;
        record.caloriesBurned = caloriesBurned > 0 ? caloriesBurned : undefined;
        record.exhaustionLevel = undefined;
        record.workoutScore = undefined;
        record.createdAt = now;
        record.updatedAt = now;
      });
      const logExercise = database
        .get<WorkoutLogExercise>('workout_log_exercises')
        .prepareCreate((record) => {
          record.workoutLogId = log.id;
          record.exerciseId = exerciseId;
          record.exerciseOrder = 0;
          record.createdAt = now;
          record.updatedAt = now;
        });
      await database.batch(log, logExercise);
      return log;
    });

    if (input.exportToHealth === false) {
      return workoutLog;
    }

    try {
      const units = await SettingsService.get(SETTINGS.units);
      const payload = {
        workoutName,
        startedAt,
        completedAt: endedAt,
        caloriesBurned: caloriesBurned > 0 ? caloriesBurned : undefined,
        workoutType: 'cardio' as const,
        units,
        activity,
        distanceM,
      };

      const hcRecordId =
        input.exportToHealth === true
          ? await writeWorkoutToHealthConnect(payload, { manual: true })
          : await writeWorkoutToHealthConnect(payload);

      if (hcRecordId) {
        await database.write(async () => {
          await workoutLog.update((record) => {
            record.externalId = hcRecordId;
          });
        });
      }
    } catch (err) {
      console.warn('Health Connect cardio write failed:', err);
      handleError(err, 'CardioLogService.logCardioSession.healthWrite');
    }

    return workoutLog;
  }
}
