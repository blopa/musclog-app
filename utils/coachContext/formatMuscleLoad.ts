import type { ContextText } from '@/utils/coachContext/types';
import { MUSCLE_LOAD_WINDOW_DAYS, WEEKLY_SETS_RANGE } from '@/utils/muscleLoad';
import { promptLabel } from '@/utils/promptLabel';
import { prompts, promptText } from '@/utils/promptText';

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
    return prompts.coachContext.muscleLoad.highLoad;
  }

  return level === 2
    ? prompts.coachContext.muscleLoad.moderateLoad
    : prompts.coachContext.muscleLoad.lightLoad;
}

function setsWord(weeklySets: number): string {
  const sets = Math.round(weeklySets * 10) / 10;
  if (weeklySets < WEEKLY_SETS_RANGE.min) {
    return promptText(prompts.coachContext.muscleLoad.setsBelowRange, {
      sets,
      min: WEEKLY_SETS_RANGE.min,
    });
  }

  if (weeklySets > WEEKLY_SETS_RANGE.max) {
    return promptText(prompts.coachContext.muscleLoad.setsAboveRange, {
      sets,
      max: WEEKLY_SETS_RANGE.max,
    });
  }

  return promptText(prompts.coachContext.muscleLoad.setsWithinRange, {
    sets,
    min: WEEKLY_SETS_RANGE.min,
    max: WEEKLY_SETS_RANGE.max,
  });
}

function line(entry: MuscleLoadLine): string {
  return promptText(prompts.coachContext.muscleLoad.muscleLine, {
    muscle: promptLabel(prompts.coachContext.muscleLoad.muscles, entry.slug),
    level: levelWord(entry.level),
    sets: setsWord(entry.weeklySets),
  });
}

export function formatMuscleLoad(input: MuscleLoadInput): ContextText | null {
  if (input.lines.length === 0) {
    return null;
  }

  const heading = promptText(prompts.coachContext.muscleLoad.heading, {
    days: MUSCLE_LOAD_WINDOW_DAYS,
  });

  return {
    short: [heading, ...input.lines.slice(0, input.shortCount).map(line)].join('\n'),
    long: [heading, ...input.lines.map(line)].join('\n'),
  };
}
