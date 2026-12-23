import { useKeyedState } from '@/hooks/useKeyedState';
import type { ReviewPatch, ReviewPosition } from '@/utils/planReview/model';
import { editWorkoutShare } from '@/utils/planReview/share';
import type { MusclogShareEnvelope, ShareRow } from '@/utils/share/shareEnvelope';

export type ShareEdit = (
  position: ReviewPosition,
  patch: ReviewPatch | null,
  replacement?: ShareRow
) => void;

/** A received share as the person has edited it, ready for the import. */
export function useShareEdit<Envelope extends MusclogShareEnvelope | null>(received: Envelope) {
  const [state, setState] = useKeyedState(
    (): { envelope: Envelope; localExerciseIds: string[] } => ({
      envelope: received,
      localExerciseIds: [],
    }),
    [received]
  );

  const edit: ShareEdit = (position, patch, replacement) =>
    setState((current) => {
      const { envelope } = current;
      if (envelope?.kind !== 'workout' && envelope?.kind !== 'workoutPlan') {
        return current;
      }

      return {
        envelope: editWorkoutShare(envelope, position, patch, replacement) as Envelope,
        localExerciseIds: replacement
          ? [...current.localExerciseIds, String(replacement.id)]
          : current.localExerciseIds,
      };
    });

  return { ...state, edit };
}
