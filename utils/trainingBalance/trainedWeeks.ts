import { differenceInCalendarDays } from 'date-fns';

import { trainingRules } from '@/utils/rules/training';

const DAYS_PER_WEEK = 7;

export type TrainedWeeks<T> = {
  current: T[][];
  baseline: T[][];
};

export function splitTrainedWeeks<T extends { performedAt: number }>(
  sets: readonly T[],
  now: number
): TrainedWeeks<T> {
  const { windowWeeks, baselineWeeks, maxLookbackWeeks } = trainingRules.trainingBalance;
  const past = sets.filter((set) => set.performedAt <= now);
  const anchor = past.reduce((latest, set) => Math.max(latest, set.performedAt), 0);

  if (
    past.length === 0 ||
    differenceInCalendarDays(now, anchor) >= maxLookbackWeeks * DAYS_PER_WEEK
  ) {
    return { current: [], baseline: [] };
  }

  const blocks = new Map<number, T[]>();
  for (const set of past) {
    const block = Math.floor(differenceInCalendarDays(anchor, set.performedAt) / DAYS_PER_WEEK);
    if (block >= maxLookbackWeeks) {
      continue;
    }

    const list = blocks.get(block);
    if (list) {
      list.push(set);
    } else {
      blocks.set(block, [set]);
    }
  }

  const newestFirst = [...blocks.keys()].sort((a, b) => a - b).map((key) => blocks.get(key) ?? []);

  return {
    current: newestFirst.slice(0, windowWeeks),
    baseline: newestFirst.slice(windowWeeks, windowWeeks + baselineWeeks),
  };
}
