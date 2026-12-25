import type { HealthProfile } from '@/utils/healthProfilePrefill';

export type HealthSimulation = 'granted' | 'partial' | 'denied' | 'unavailable';

export const readHealthSimulation = (): HealthSimulation | null => null;

export const simulatedHealthProfile = (
  _simulation: HealthSimulation,
  _nowMs?: number
): HealthProfile => ({});
