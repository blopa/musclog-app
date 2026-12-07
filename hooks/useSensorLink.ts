import { useSyncExternalStore } from 'react';

import { sensorLink } from '@/services/devices/sensorLink';
import { workoutSensorSession } from '@/services/devices/workoutSensorSession';
import type { LinkState } from '@/utils/devices/linkMachine';

export function useSensorLink(): LinkState {
  return useSyncExternalStore(sensorLink.subscribe, sensorLink.getSnapshot, sensorLink.getSnapshot);
}

export function useIsWorkoutUsingSensor(): boolean {
  return useSyncExternalStore(
    workoutSensorSession.subscribe,
    workoutSensorSession.isActive,
    workoutSensorSession.isActive
  );
}
