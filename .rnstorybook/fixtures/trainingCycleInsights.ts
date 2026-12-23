import { computeInsights } from '@/utils/cycle/cycleInsights';

import { useMenstrualCycle } from './trainingCycle';
export function useCycleInsights() {
  const { periods, history, dayLogs, moods } = useMenstrualCycle();
  return { insights: computeInsights({ periods, history, dayLogs, moods }), sessions: {} };
}
