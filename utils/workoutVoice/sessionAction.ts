import type { SessionBlock, SessionSetRowModel } from '@/components/workout/session/sessionModel';
import {
  draftFromSet,
  linkEffortPatch,
  reconcileWeightDraft,
  stampWeightPatch,
} from '@/components/workout/session/setDraft';
import type { Units } from '@/constants/settings';
import type { EnrichedWorkoutLogSet } from '@/database/services/WorkoutService';
import type { SessionDraft } from '@/hooks/useWorkoutSessionController';
import { normalizeNote } from '@/utils/noteText';
import { clampRestSeconds, resolveRestSeconds } from '@/utils/restTimer';
import type { ParsedLogSet, ParsedRestTimer } from '@/utils/workoutVoice/types';

function formatNumber(value: number, locale: string, maximumFractionDigits: number): string {
  return new Intl.NumberFormat(locale, { useGrouping: false, maximumFractionDigits }).format(value);
}

export function findNextUnresolvedRow(block: SessionBlock | undefined): SessionSetRowModel | null {
  return block?.rows.find((row) => row.set.completionStatus === 'planned') ?? null;
}

export function buildVoiceLogSetDraft({
  set,
  existingDraft,
  slots,
  exerciseUnits,
  locale,
}: {
  set: EnrichedWorkoutLogSet;
  existingDraft: Partial<SessionDraft> | undefined;
  slots: ParsedLogSet;
  exerciseUnits: Units;
  locale: string;
}): { units: Units; draft: SessionDraft } {
  let units: Units = exerciseUnits;
  if (slots.weight?.unit === 'lb') {
    units = 'imperial';
  } else if (slots.weight?.unit === 'kg') {
    units = 'metric';
  }

  let draft: SessionDraft = {
    ...draftFromSet(set, units, locale),
    ...existingDraft,
    ...reconcileWeightDraft(existingDraft, units, locale),
  };

  if (slots.weight !== null) {
    const weightText = formatNumber(slots.weight.value, locale, 2);
    draft = {
      ...draft,
      ...stampWeightPatch({ weight: weightText }, units, locale),
    };
  }

  if (slots.reps !== null) {
    draft = {
      ...draft,
      reps: String(slots.reps),
    };
  }

  if (slots.rir !== null) {
    const rirText = formatNumber(slots.rir, locale, 1);
    draft = {
      ...draft,
      ...linkEffortPatch({ rir: rirText }, locale),
    };
  }

  return { units, draft };
}

export function mergeVoiceSessionNote(
  existingNote: string | null | undefined,
  spokenNote: string
): string {
  const existing = normalizeNote(existingNote);
  const added = normalizeNote(spokenNote);
  if (!added) {
    return existing ?? '';
  }

  if (!existing) {
    return added;
  }

  return normalizeNote(`${existing}\n${added}`) ?? added;
}

export type NextExercisePlan =
  { kind: 'alreadyLast' } | { kind: 'move'; nextBlock: SessionBlock; unresolvedCount: number };

export function planNextExercise(
  blocks: readonly SessionBlock[],
  currentBlock: SessionBlock | undefined
): NextExercisePlan {
  if (!currentBlock) {
    return { kind: 'alreadyLast' };
  }

  const index = blocks.findIndex((block) => block.logExerciseId === currentBlock.logExerciseId);
  if (index < 0 || index >= blocks.length - 1) {
    return { kind: 'alreadyLast' };
  }

  const unresolvedCount = blocks[index].rows.filter(
    (row) => row.set.completionStatus === 'planned'
  ).length;

  return {
    kind: 'move',
    nextBlock: blocks[index + 1],
    unresolvedCount,
  };
}

export type RestTimerPlan =
  | { kind: 'skip' }
  | { kind: 'start'; seconds: number }
  | { kind: 'adjust'; deltaSeconds: number; nextSeconds: number }
  | { kind: 'noActiveRest' };

export function planRestTimerAction(
  command: ParsedRestTimer,
  state: {
    resting: boolean;
    restSeconds: number;
    setRestSeconds: number | null | undefined;
    defaultRest: number;
  }
): RestTimerPlan {
  switch (command.action) {
    case 'skip':
      return state.resting ? { kind: 'skip' } : { kind: 'noActiveRest' };
    case 'start':
      return {
        kind: 'start',
        seconds: command.seconds ?? resolveRestSeconds(state.setRestSeconds, state.defaultRest),
      };
    case 'adjust':
      if (state.resting) {
        return {
          kind: 'adjust',
          deltaSeconds: command.deltaSeconds,
          nextSeconds: Math.max(1, state.restSeconds + command.deltaSeconds),
        };
      }

      if (command.deltaSeconds > 0) {
        return { kind: 'start', seconds: clampRestSeconds(command.deltaSeconds) };
      }

      return { kind: 'noActiveRest' };
  }
}
