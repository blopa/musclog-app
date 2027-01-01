import { SETTINGS } from '@/constants/settingDefinitions';
import { formatAppDecimal, formatAppInteger } from 'platework/src/utils/formatAppNumber';
import { Platform } from 'react-native';
import { ExerciseSegmentType, ExerciseType, RecordingMethod } from 'react-native-health-connect';

import type { Units } from '@/constants/settings';
import { SettingsService } from '@/database/services/SettingsService';
import i18n from '@/lang/lang';
import { formatEnergyWithUnitLabel } from '@/utils/energyLabel';
import { formatDisplayWeightKg } from '@/utils/formatDisplayWeight';
import { handleError } from '@/utils/handleError';
import { resolveHealthActivity } from '@/utils/healthWorkoutActivity';
import { kgToDisplay } from '@/utils/unitConversion';
import { getWeightUnitI18nKey } from '@/utils/units';

import { healthConnectService, HealthConnectStatus } from './healthConnect';
import { isHealthScopeEnabled } from './healthSyncScopes';

export interface SegmentItem {
  exerciseName: string;
  totalReps: number;
  sets: { reps: number; weight: number }[];
}

export interface CompletedWorkoutPayload {
  workoutName: string;
  startedAt: number;
  completedAt: number;
  totalVolume?: number;
  caloriesBurned?: number;
  workoutType?: string;
  units?: Units;
  segmentItems?: SegmentItem[];
  activity?: 'walk' | 'run';
  distanceM?: number;
}

function mapWorkoutTypeToHealthConnect(
  workoutType: string | undefined,
  activity?: 'walk' | 'run'
): number {
  // eslint-disable-next-line @typescript-eslint/switch-exhaustiveness-check
  switch (resolveHealthActivity(workoutType, activity)) {
    case 'walking':
      return ExerciseType.WALKING;
    case 'running':
      return ExerciseType.RUNNING;
    case 'strength':
      return ExerciseType.STRENGTH_TRAINING;
    case 'cardio':
      return ExerciseType.HIGH_INTENSITY_INTERVAL_TRAINING;
    case 'flexibility':
      return ExerciseType.STRETCHING;
    case 'calisthenics':
      return ExerciseType.CALISTHENICS;
    default:
      return ExerciseType.OTHER_WORKOUT;
  }
}

function buildSegments(
  startedAt: number,
  completedAt: number,
  segmentItems: SegmentItem[]
): { startTime: string; endTime: string; segmentType: number; repetitions: number }[] {
  if (segmentItems.length === 0) {
    return [];
  }

  const durationMs = completedAt - startedAt;
  const segmentDurationMs = durationMs / segmentItems.length;
  return segmentItems.map((item, index) => {
    const segStart = startedAt + index * segmentDurationMs;
    const segEnd = index === segmentItems.length - 1 ? completedAt : segStart + segmentDurationMs;
    return {
      startTime: new Date(segStart).toISOString(),
      endTime: new Date(segEnd).toISOString(),
      segmentType: ExerciseSegmentType.OTHER_WORKOUT,
      repetitions: item.totalReps,
    };
  });
}

function formatSegmentBreakdown(
  segmentItems: SegmentItem[],
  unitLabel: string,
  units: Units
): string {
  const locale = i18n.resolvedLanguage ?? i18n.language;
  const formatDisplayWeight = (displayKg: number) => {
    const rounded = displayKg % 1 === 0 ? displayKg : Math.round(displayKg * 10) / 10;
    return rounded % 1 === 0
      ? formatAppInteger(locale, Math.round(rounded))
      : formatAppDecimal(locale, rounded, 1);
  };

  return segmentItems
    .map((item) => {
      const setStr = item.sets
        .filter((s) => s.reps > 0 || s.weight > 0)
        .map((s) => {
          const displayWeight = kgToDisplay(s.weight, units);
          return i18n.t('healthConnect.repsWeightFormat', {
            reps: s.reps,
            weight: formatDisplayWeight(displayWeight),
            unit: unitLabel,
          });
        })
        .join(', ');

      const valueStr = setStr
        ? setStr
        : i18n.t('progression.repsShort', { reps: formatAppInteger(locale, item.totalReps) });
      return i18n.t('common.labelColonValue', {
        label: item.exerciseName,
        value: valueStr,
      });
    })
    .join('; ');
}

/**
 * `manual` is a person choosing "Save to Health Connect" for one workout; it ignores the
 * "Export workouts" category switch, which only stops the automatic writes (cardio sessions).
 */
export async function writeWorkoutToHealthConnect(
  payload: CompletedWorkoutPayload,
  options: { manual?: boolean } = {}
): Promise<string | undefined> {
  if (Platform.OS !== 'android') {
    return undefined;
  }

  if (!options.manual && !(await isHealthScopeEnabled('writeHealthWorkouts'))) {
    return undefined;
  }

  try {
    const status = healthConnectService.getStatus();
    if (status !== HealthConnectStatus.AVAILABLE) {
      try {
        await healthConnectService.initializeHealthConnect();
      } catch {
        return undefined;
      }
    }

    const hasWrite = await healthConnectService.hasPermissionForRecordType(
      'ExerciseSession',
      'write'
    );

    if (!hasWrite) {
      return undefined;
    }

    const startTime = new Date(payload.startedAt).toISOString();
    const endTime = new Date(payload.completedAt).toISOString();

    const units: Units = payload.units ?? (await SettingsService.get(SETTINGS.units));
    const unitLabel = i18n.t(getWeightUnitI18nKey(units));

    const noteParts: string[] = [];
    if (payload.caloriesBurned != null && payload.caloriesBurned > 0) {
      noteParts.push(
        i18n.t('healthConnect.workoutCaloriesNote', {
          calories: formatEnergyWithUnitLabel(payload.caloriesBurned, 'kcal'),
        })
      );
    }

    if (payload.totalVolume != null && payload.totalVolume > 0) {
      const locale = i18n.resolvedLanguage ?? i18n.language;
      noteParts.push(
        i18n.t('healthConnect.workoutVolumeNote', {
          volume: formatDisplayWeightKg(locale, units, payload.totalVolume),
          unit: unitLabel,
        })
      );
    }

    if (payload.segmentItems && payload.segmentItems.length > 0) {
      const breakdown = formatSegmentBreakdown(payload.segmentItems, unitLabel, units);
      if (breakdown) {
        noteParts.push(breakdown);
      }
    }

    const notes = noteParts.length > 0 ? noteParts.join('\n') : undefined;

    const segments =
      payload.segmentItems && payload.segmentItems.length > 0
        ? buildSegments(payload.startedAt, payload.completedAt, payload.segmentItems)
        : undefined;

    const record = {
      recordType: 'ExerciseSession' as const,
      exerciseType: mapWorkoutTypeToHealthConnect(payload.workoutType, payload.activity),
      startTime,
      endTime,
      title: `Musclog - ${payload.workoutName}`,
      notes,
      segments,
      metadata: {
        dataOrigin: 'Musclog',
        recordingMethod: RecordingMethod.RECORDING_METHOD_ACTIVELY_RECORDED,
      },
    };

    const recordIds = await healthConnectService.insertRecords([record]);

    // Distance is not a field of the session: Health Connect keeps it as a record of its own, and
    // it needs its own permission. It is best effort — the session is already saved, and a user who
    // has not granted distance still gets the walk or run.
    if (payload.distanceM != null && payload.distanceM > 0) {
      try {
        if (await healthConnectService.hasPermissionForRecordType('Distance', 'write')) {
          await healthConnectService.insertRecords([
            {
              recordType: 'Distance' as const,
              startTime,
              endTime,
              distance: { value: payload.distanceM, unit: 'meters' as const },
              metadata: {
                dataOrigin: 'Musclog',
                recordingMethod: RecordingMethod.RECORDING_METHOD_ACTIVELY_RECORDED,
              },
            },
          ]);
        }
      } catch (distanceError) {
        console.warn('[healthConnectWorkout] Failed to write distance:', distanceError);
      }
    }

    return recordIds[0];
  } catch (error) {
    handleError(error, 'healthConnectWorkout.android.writeWorkoutToHealthConnect');
    console.warn('[healthConnectWorkout] Failed to write workout to Health Connect:', error);
    return undefined;
  }
}
