import {
  EMPTY_HEALTH_PROFILE,
  type HealthProfile,
  type HealthProfileAccess,
} from '@/utils/healthProfilePrefill';

import { readHealthSimulation, simulatedHealthProfile } from './healthSimulation';

export async function isHealthProfileAvailable(): Promise<boolean> {
  const simulation = readHealthSimulation();

  return simulation !== null && simulation !== 'unavailable';
}

export async function requestHealthProfileAccess(): Promise<HealthProfileAccess> {
  const simulation = readHealthSimulation();

  return { grantedAny: simulation === 'granted' || simulation === 'partial' };
}

export async function fetchHealthProfile(nowMs: number = Date.now()): Promise<HealthProfile> {
  const simulation = readHealthSimulation();

  return simulation ? simulatedHealthProfile(simulation, nowMs) : EMPTY_HEALTH_PROFILE;
}
