import { action } from 'storybook/actions';

import type { DatedHealthObservation } from '@/utils/cycle/healthObservations';

import { cycleToday } from './trainingCycle';
export const cycleHealthSupported = true;
export async function readCycleHealth(): Promise<DatedHealthObservation[]> {
  action('Read cycle health (fixture)')();
  return [
    {
      id: 'story-health-reading',
      date: cycleToday,
      source: 'healthkit',
      kind: 'temperatureC',
      value: 36.5,
    },
  ];
}

export async function writeCycleHealth(logs: readonly unknown[]) {
  action('Write cycle health (fixture)')(logs);
  return logs.length;
}
