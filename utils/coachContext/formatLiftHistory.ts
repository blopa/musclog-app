import { coachDayLabel } from '@/utils/coachContext/dayLabel';
import type { ContextText } from '@/utils/coachContext/types';
import { prompts, promptText } from '@/utils/promptText';
import { promptUnit } from '@/utils/promptUnit';

export type LiftSet = { weight: number; reps: number; rir: number | null };

export type LiftSession = { day: Date; sets: LiftSet[] };

export type LiftHistoryInput = {
  exerciseName: string;
  unit: 'kg' | 'lbs';
  loaded: boolean;
  sessions: LiftSession[];
  totalSessions: number;
  bestE1rm: number | null;
  shortCount: number;
};

function oneDecimal(value: number): string {
  return String(Math.round(value * 10) / 10);
}

function setText(set: LiftSet, input: LiftHistoryInput): string {
  const work = input.loaded
    ? `${oneDecimal(set.weight)} ${promptUnit(input.unit)} x ${set.reps}`
    : promptText(prompts.coachContext.liftHistory.repsOnly, { reps: set.reps });

  return set.rir === null
    ? work
    : promptText(prompts.coachContext.liftHistory.setWithRir, { work, rir: set.rir });
}

function topSet(sets: LiftSet[]): LiftSet {
  return sets.reduce((best, set) =>
    set.weight > best.weight || (set.weight === best.weight && set.reps > best.reps) ? set : best
  );
}

export function formatLiftHistory(input: LiftHistoryInput): ContextText | null {
  if (input.sessions.length === 0) {
    return null;
  }

  const heading = promptText(prompts.coachContext.liftHistory.heading, {
    exerciseName: input.exerciseName,
  });
  const summary = [
    promptText(prompts.coachContext.liftHistory.completedSessions, { count: input.totalSessions }),
  ];
  if (input.loaded && input.bestE1rm !== null) {
    summary.push(
      promptText(prompts.coachContext.liftHistory.bestE1rm, {
        weight: oneDecimal(input.bestE1rm),
        unit: promptUnit(input.unit),
      })
    );
  }

  const longLines = input.sessions.map((session) =>
    promptText(prompts.coachContext.liftHistory.sessionLine, {
      day: coachDayLabel(session.day),
      sets: session.sets.map((set) => setText(set, input)).join(', '),
    })
  );
  const shortLines = input.sessions.slice(0, input.shortCount).map((session) =>
    promptText(prompts.coachContext.liftHistory.topSetLine, {
      day: coachDayLabel(session.day),
      set: setText(topSet(session.sets), input),
    })
  );

  return {
    short: [heading, ...summary, ...shortLines].join('\n'),
    long: [heading, ...summary, ...longLines].join('\n'),
  };
}
