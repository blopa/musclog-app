import type { FormattedBlock } from '@/utils/coachContext/formatLiftHistory';
import { MUSCLE_LOAD_WINDOW_DAYS, WEEKLY_SETS_RANGE } from '@/utils/muscleLoad';

export type MuscleLoadLine = {
  slug: string;
  level: number;
  weeklySets: number;
};

export type MuscleLoadInput = {
  lines: MuscleLoadLine[];
  shortCount: number;
};

function levelWord(level: number): string {
  if (level >= 3) {
    return 'high load';
  }

  return level === 2 ? 'moderate load' : 'light load';
}

function setsWord(weeklySets: number): string {
  const sets = Math.round(weeklySets * 10) / 10;
  let range = `within ${WEEKLY_SETS_RANGE.min} to ${WEEKLY_SETS_RANGE.max}`;
  if (weeklySets < WEEKLY_SETS_RANGE.min) {
    range = `below ${WEEKLY_SETS_RANGE.min}`;
  } else if (weeklySets > WEEKLY_SETS_RANGE.max) {
    range = `above ${WEEKLY_SETS_RANGE.max}`;
  }

  return `counted sets this week: ${sets}, ${range}`;
}

function line(entry: MuscleLoadLine): string {
  return `- ${entry.slug.replace(/-/g, ' ')}: ${levelWord(entry.level)}; ${setsWord(entry.weeklySets)}.`;
}

export function formatMuscleLoad(input: MuscleLoadInput): FormattedBlock | null {
  if (input.lines.length === 0) {
    return null;
  }

  const heading = `Recent training load by muscle, from the app (counted sets in the last ${MUSCLE_LOAD_WINDOW_DAYS} days; what was trained, not whether a muscle is ready):`;

  return {
    short: [heading, ...input.lines.slice(0, input.shortCount).map(line)].join('\n'),
    long: [heading, ...input.lines.map(line)].join('\n'),
  };
}
