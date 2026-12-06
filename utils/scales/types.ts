import type { DeviceErrorCode } from '@/utils/devices/deviceErrors';

export type MeasurementMethod =
  'measured' | 'scaleEstimate' | 'impedanceEstimate' | 'impedanceEquation';

export const MEASUREMENT_METHODS = [
  'measured',
  'scaleEstimate',
  'impedanceEstimate',
  'impedanceEquation',
] as const satisfies readonly MeasurementMethod[];

export type CompositionMetric =
  'bodyFat' | 'muscleMass' | 'leanMass' | 'water' | 'boneMass' | 'visceralFat';

export interface ScaleComposition {
  value: number;
  method: MeasurementMethod;
}

export interface ScaleReadingDraft {
  scaleDeviceId: string;
  adapter: string;
  measuredAt: number;
  fromScaleClock: boolean;
  fromMemory: boolean;
  weightKg: number;
  impedanceOhm: number | null;
  composition: Partial<Record<CompositionMetric, ScaleComposition>>;
  userSlot: number | null;
}

export type ScaleReadingStatus = 'saved' | 'pending' | 'dismissed';

export type WeighInPhase =
  'idle' | 'blocked' | 'listening' | 'connecting' | 'measuring' | 'complete' | 'failed';

export type ReadingDecision =
  | { kind: 'save' }
  | { kind: 'duplicate'; of: 'reading' | 'metric' | 'deletedMetric' }
  | { kind: 'review'; reason: 'farFromLast' | 'noProfileForFat' | 'implausible' }
  | { kind: 'reject'; reason: 'outOfRange' };

export type WeighInErrorCode =
  DeviceErrorCode | 'unsupportedScale' | 'interrupted' | 'radioBusy' | 'noScaleFound';

export type FinalWeighIn = Omit<ScaleReadingDraft, 'scaleDeviceId'>;
