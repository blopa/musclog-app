import { action } from 'storybook/actions';

import type { StoredBleWorkoutFile } from '@/utils/bleWorkoutDataStorage';

const demoFile: StoredBleWorkoutFile = {
  version: 1,
  workoutLogId: 'storybook-workout-log',
  exerciseName: 'Barbell Squat',
  muscleGroup: 'quadriceps',
  equipmentType: 'barbell',
  mechanicType: 'compound',
  setNumber: 1,
  reps: 8,
  deviceId: 'storybook-sensor',
  deviceDisplayName: 'Demo movement sensor',
  startedAt: '2026-11-20T12:00:00Z',
  stoppedAt: '2026-11-20T12:00:03Z',
  sampleCount: 3,
  samples: [0, 1, 2].map((n) => ({
    timestamp: 1795176000000 + n * 1000,
    accel: { x: 0, y: n, z: 1 },
    gyro: { x: 0, y: n, z: 0 },
    angle: { x: n * 15, y: 0, z: 0 },
  })),
  uri: 'storybook://movement.json',
  fileName: 'movement.json',
  sortTimestampMs: 1795176000000,
};
let files = [demoFile];
export const BLE_DATA_POINTS_PER_REP = 10;
export const BLE_DATA_POINTS_MIN = 50;
export const cleanupStaleBleWorkoutTrackingFiles = async () => {};

export const loadAllBleWorkoutFiles = async () => [...files];
export const deleteBleWorkoutFile = async (uri: string) => {
  files = files.filter((f) => f.uri !== uri);
  action('Delete synthetic movement file')(uri);
};

export const createBleWorkoutZipFile = async () => 'storybook://movement.zip';
export const deleteBleWorkoutArchiveFile = async () => {};

export const readBleDataPointsFile = async () => [...demoFile.samples];
export const deleteBleDataPointsFiles = async () => {};

export const createBleWorkoutTrackingTempFile = () => {
  throw new Error('Movement recording unavailable in catalogue');
};

export const appendBleWorkoutSamplesToNdjsonFile = () => {};

export const ensureBleWorkoutDataDir = async () => null;
export const ensureBleWorkoutShareDir = async () => null;
export const buildBleWorkoutFileName = () => 'movement.json';
export const saveBleWorkoutFile = async () => 'storybook://movement.json';
export const compressRawToDataPoints = async () => [];
export const isBleWorkoutFile = (value: unknown) =>
  typeof value === 'object' && value !== null && 'samples' in value;
