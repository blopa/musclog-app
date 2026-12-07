import { createListeners } from '@/utils/createListeners';

const changes = createListeners();
let mounts = 0;

export const workoutSensorSession = {
  subscribe: changes.subscribe,
  isActive: (): boolean => mounts > 0,
  markMounted: (): (() => void) => {
    mounts += 1;
    changes.notify();

    return () => {
      mounts -= 1;
      changes.notify();
    };
  },
};
