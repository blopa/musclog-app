import { randomUUID } from 'expo-crypto';
import { useCallback, useEffect, useEffectEvent, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useSnackbar } from '@/context/SnackbarContext';
import type WorkoutLog from '@/database/models/WorkoutLog';
import { UserMetricService } from '@/database/services/UserMetricService';
import { UserService } from '@/database/services/UserService';
import type { CurrentSetData } from '@/hooks/useActiveWorkout';
import { useSavedDevices } from '@/hooks/useSavedDevices';
import { useSensorLink } from '@/hooks/useSensorLink';
import { type LinkEndedReason, sensorLink } from '@/services/devices/sensorLink';
import { workoutSensorSession } from '@/services/devices/workoutSensorSession';
import {
  appendBleWorkoutSamplesToNdjsonFile,
  type BleWorkoutSample,
  compressRawToDataPoints,
  createBleWorkoutTrackingTempFile,
  saveBleWorkoutFile,
} from '@/utils/bleWorkoutDataStorage';
import { localDayHalfOpenRange, MS_PER_SOLAR_DAY } from '@/utils/calendarDate';
import { deviceStatus } from '@/utils/devices/linkMachine';
import { handleError } from '@/utils/handleError';

type RecordingOwner = {
  setId: string;
  workoutLogId: string;
  exerciseName: string;
  muscleGroup: string;
  equipmentType: string;
  mechanicType: string;
  setNumber: number;
  reps: number;
  deviceId: string;
  deviceDisplayName: string;
};

type Recording = {
  owner: RecordingOwner;
  linkKey: string;
  tempFile: ReturnType<typeof createBleWorkoutTrackingTempFile>;
  startedAt: number;
  sampleCount: number;
  unsubscribe: () => void;
};

type SavedSetRecording = { setId: string; uri: string; reps: number };

type StopOptions = { logged?: { setId: string; reps: number }; incomplete?: boolean };

type SessionBleTrackingInput = {
  workoutLogId: string | undefined;
  workoutLog: WorkoutLog | null | undefined;
  currentSetData: CurrentSetData | null;
  reps: number;
  bleGenerateChartPayload: boolean;
  autoConnect: boolean;
  isSettingsLoading: boolean;
};

const MIN_CHART_SAMPLES = 20;

function deleteTempFile(tempFile: Recording['tempFile']) {
  try {
    tempFile.parentDirectory.delete();
    return;
  } catch {}

  try {
    tempFile.delete();
  } catch {}
}

async function readUserSnapshot(at: Date) {
  const snapshot: {
    userHeightCm?: number;
    userAgeYears?: number;
    userGender?: string;
    userWeightKg?: number;
  } = {};

  try {
    const [heightMetric, user, weightMetric] = await Promise.all([
      UserMetricService.getLatest('height'),
      UserService.getCurrentUser(),
      UserMetricService.getLatest('weight'),
    ]);

    if (heightMetric) {
      snapshot.userHeightCm = (await heightMetric.getDecrypted()).value;
    }

    if (user?.dateOfBirth) {
      snapshot.userAgeYears = Math.floor(
        (at.getTime() - user.dateOfBirth) / (365.25 * MS_PER_SOLAR_DAY)
      );
    }

    if (user?.gender) {
      snapshot.userGender = user.gender;
    }

    if (weightMetric) {
      const { start, nextStart } = localDayHalfOpenRange(at);
      if (weightMetric.date >= start && weightMetric.date < nextStart) {
        snapshot.userWeightKg = (await weightMetric.getDecrypted()).value;
      }
    }
  } catch {}

  return snapshot;
}

/** Records the saved sensor during sets. Connecting and reconnecting belong to `sensorLink`. */
export function useSessionBleTracking({
  workoutLogId,
  workoutLog,
  currentSetData,
  reps,
  bleGenerateChartPayload,
  autoConnect,
  isSettingsLoading,
}: SessionBleTrackingInput) {
  const { t } = useTranslation();
  const { showSnackbar } = useSnackbar();
  const { devices } = useSavedDevices();
  const device = devices[0] ?? null;
  const deviceId = device?.deviceId ?? null;
  const link = useSensorLink();
  const status = deviceStatus(link, deviceId);
  const [recordingStartedAt, setRecordingStartedAt] = useState<number | null>(null);
  const recordingRef = useRef<Recording | null>(null);
  const pendingRecordingRef = useRef<SavedSetRecording | null>(null);
  const savingRef = useRef(false);
  const isLive = Boolean(workoutLogId && workoutLog && !workoutLog.completedAt);

  useEffect(() => {
    if (!isLive) {
      return;
    }

    const unmark = workoutSensorSession.markMounted();
    return () => {
      unmark();
      sensorLink.release('workout');
    };
  }, [isLive]);

  useEffect(() => {
    if (isLive && autoConnect && !isSettingsLoading && deviceId) {
      sensorLink.acquire('workout', deviceId);
    }
  }, [isLive, autoConnect, isSettingsLoading, deviceId]);

  const takeRecording = useCallback(() => {
    const recording = recordingRef.current;
    if (!recording) {
      return null;
    }

    recordingRef.current = null;
    recording.unsubscribe();
    setRecordingStartedAt(null);
    return recording;
  }, []);

  const discardRecording = useCallback(() => {
    const recording = takeRecording();
    if (recording) {
      pendingRecordingRef.current = null;
      deleteTempFile(recording.tempFile);
    }
  }, [takeRecording]);

  const stopAndSave = useCallback(
    async ({ logged, incomplete = false }: StopOptions = {}): Promise<boolean> => {
      const recording = takeRecording();
      if (!recording) {
        return false;
      }

      const { owner, tempFile, sampleCount, startedAt } = recording;
      if (sampleCount === 0) {
        deleteTempFile(tempFile);
        return false;
      }

      savingRef.current = true;
      try {
        const stoppedAt = new Date();
        let recordedReps = owner.reps;
        if (currentSetData?.set.id === owner.setId) {
          recordedReps = reps;
        }

        if (logged?.setId === owner.setId) {
          recordedReps = logged.reps;
        }

        const uri = await saveBleWorkoutFile({
          version: 1,
          ...owner,
          reps: recordedReps,
          startedAt: new Date(startedAt).toISOString(),
          stoppedAt: stoppedAt.toISOString(),
          sampleCount,
          ...(await readUserSnapshot(stoppedAt)),
          ...(incomplete ? { incomplete: true } : null),
          samplesFile: tempFile,
        });

        if (!incomplete && bleGenerateChartPayload && sampleCount >= MIN_CHART_SAMPLES) {
          pendingRecordingRef.current = { setId: owner.setId, uri, reps: recordedReps };
        }

        if (!incomplete) {
          showSnackbar('success', t('workoutSession.trackingSaved', { count: sampleCount }));
        }

        return true;
      } catch (err) {
        // eslint-disable-next-line @typescript-eslint/no-floating-promises
        handleError(err, 'workout-session.stopTrackingAndSave');
        return false;
      } finally {
        savingRef.current = false;
      }
    },
    [bleGenerateChartPayload, currentSetData, reps, showSnackbar, t, takeRecording]
  );

  const onLinkEnded = useEffectEvent((linkKey: string, reason: LinkEndedReason) => {
    if (recordingRef.current?.linkKey !== linkKey) {
      return;
    }

    void stopAndSave({ incomplete: true }).then((saved) => {
      if (saved && reason !== 'requested') {
        showSnackbar('error', t('workoutSession.sensorLostWhileRecording'), { duration: 0 });
      }
    });
  });

  useEffect(() => sensorLink.onLinkEnded((linkKey, reason) => onLinkEnded(linkKey, reason)), []);

  const startRecording = useCallback(() => {
    const linkKey = sensorLink.currentLinkKey();
    if (
      recordingRef.current ||
      savingRef.current ||
      !currentSetData ||
      !workoutLog ||
      !device ||
      !linkKey ||
      sensorLink.getSnapshot().deviceId !== device.deviceId
    ) {
      return;
    }

    try {
      const recording: Recording = {
        linkKey,
        tempFile: createBleWorkoutTrackingTempFile(randomUUID()),
        startedAt: Date.now(),
        sampleCount: 0,
        unsubscribe: () => undefined,
        owner: {
          setId: currentSetData.set.id,
          workoutLogId: workoutLog.id,
          exerciseName: currentSetData.exercise.name ?? '',
          muscleGroup: currentSetData.exercise.muscleGroup ?? '',
          equipmentType: currentSetData.exercise.equipmentType ?? '',
          mechanicType: currentSetData.exercise.mechanicType ?? '',
          setNumber: currentSetData.setNumber,
          reps,
          deviceId: device.deviceId,
          deviceDisplayName: device.displayName,
        },
      };

      recording.unsubscribe = sensorLink.onBatch((batch, batchLinkKey) => {
        if (batchLinkKey !== recording.linkKey) {
          return;
        }

        const samples: BleWorkoutSample[] = [];
        for (const packet of batch.packets) {
          if (packet.kind === 'motion') {
            samples.push({
              timestamp: packet.timestamp,
              accel: { ...packet.accel },
              gyro: { ...packet.gyro },
              angle: { ...packet.angle },
            });
          }
        }

        if (samples.length === 0) {
          return;
        }

        recording.sampleCount += samples.length;
        appendBleWorkoutSamplesToNdjsonFile(recording.tempFile, samples);
      });

      pendingRecordingRef.current = null;
      recordingRef.current = recording;
      setRecordingStartedAt(recording.startedAt);
    } catch (err) {
      // eslint-disable-next-line @typescript-eslint/no-floating-promises
      handleError(err, 'workout-session.handleStartTracking');
    }
  }, [currentSetData, workoutLog, reps, device]);

  const stopRecording = async () => {
    await stopAndSave();
  };

  const finishSetRecording = async (setId?: string, loggedReps?: number) => {
    await stopAndSave({
      logged: setId && loggedReps !== undefined ? { setId, reps: loggedReps } : undefined,
    });

    return pendingRecordingRef.current;
  };

  const attachRecordingToSet = (setId: string, loggedReps: number) => {
    const recording = pendingRecordingRef.current;
    if (!recording || recording.setId !== setId) {
      return;
    }

    pendingRecordingRef.current = null;
    if (bleGenerateChartPayload && loggedReps > 0) {
      void compressRawToDataPoints(recording.uri, recording.setId, loggedReps).catch(() => {});
    }
  };

  useEffect(() => {
    // eslint-disable-next-line react-you-might-not-need-an-effect/no-adjust-state-on-prop-change -- moving to another set stops the sensor subscription and deletes the half-recorded file, which is external cleanup, not state to adjust
    discardRecording();
  }, [currentSetData?.set.id, discardRecording]);

  useEffect(() => () => discardRecording(), [discardRecording]);

  return {
    device,
    link,
    status,
    isRecording: recordingStartedAt !== null,
    recordingStartedAt,
    startRecording,
    stopRecording,
    finishSetRecording,
    attachRecordingToSet,
  };
}
