import { useKeyedState } from '@/hooks/useKeyedState';
import type { ReviewEdit } from '@/utils/planReview/model';
import { editWorkoutShare } from '@/utils/planReview/share';
import type { MusclogShareEnvelope, WorkoutShareEnvelope } from '@/utils/share/shareEnvelope';

export type ShareEdit = (change: ReviewEdit) => void;

export function useShareEdit<Envelope extends MusclogShareEnvelope | null>(received: Envelope) {
  const [state, setState] = useKeyedState(
    (): { envelope: Envelope; localExerciseIds: string[] } => ({
      envelope: received,
      localExerciseIds: [],
    }),
    [received]
  );

  const edit: ShareEdit = (change) =>
    setState((current) => {
      const { envelope } = current;
      if (envelope?.kind !== 'workout' && envelope?.kind !== 'workoutPlan') {
        return current;
      }

      const workoutShare: WorkoutShareEnvelope = envelope;
      const edited = editWorkoutShare(workoutShare, change);

      return edited.envelope === workoutShare
        ? current
        : {
            envelope: edited.envelope as Envelope,
            localExerciseIds: [...current.localExerciseIds, ...edited.pickedExerciseIds],
          };
    });

  return { ...state, edit };
}
