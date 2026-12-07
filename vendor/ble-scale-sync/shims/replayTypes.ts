import type {
  AdapterRuntimeConfig,
  BodyComposition,
  ScaleAuth,
  ScaleReading,
  UserProfile,
} from '../src/interfaces/scale-adapter';
import type { Trace } from '../tests/helpers/replay/trace';
import type { WeightUnit } from './configTypes';

export interface ReplayOptions {
  profile?: UserProfile;
  weightUnit?: WeightUnit;
  scaleAuth?: ScaleAuth;
  chars?: string[];
  now?: number;
  timeZone?: string;
}

export interface SessionResult {
  settled: { by: 'reading' | 'disconnect' | 'error' | 'never'; atMs: number; error?: string };
  reading: ScaleReading | null;
  history: ScaleReading[];
  subscribes: { seq: number; atMs: number; uuid: string }[];
  writes: { seq: number; atMs: number; uuid: string; hex: string; withResponse: boolean }[];
  rxDropped: number;
  payload: BodyComposition | null;
}

export interface SessionFixture extends ReplayOptions {
  adapter: string;
  config?: AdapterRuntimeConfig;
  persists?: { keys: (keyof SessionResult)[]; why: string };
  identityBound?: string;
  traces: Record<string, Trace>;
}
