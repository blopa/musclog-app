import { workoutSensorSession } from '@/services/devices/workoutSensorSession';

describe('workoutSensorSession', () => {
  it('is active while at least one workout screen is mounted', () => {
    expect(workoutSensorSession.isActive()).toBe(false);
    const first = workoutSensorSession.markMounted();
    const second = workoutSensorSession.markMounted();
    first();
    expect(workoutSensorSession.isActive()).toBe(true);
    second();
    expect(workoutSensorSession.isActive()).toBe(false);
  });

  it('tells subscribers when it changes and stops after they unsubscribe', () => {
    const listener = jest.fn();
    const unsubscribe = workoutSensorSession.subscribe(listener);
    const unmark = workoutSensorSession.markMounted();
    unmark();
    expect(listener).toHaveBeenCalledTimes(2);
    unsubscribe();
    workoutSensorSession.markMounted()();
    expect(listener).toHaveBeenCalledTimes(2);
  });
});
