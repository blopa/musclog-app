import { useKeyedState } from '@/hooks/useKeyedState';
import type { ReviewEdit } from '@/utils/planReview/model';
import { editWorkoutShare } from '@/utils/planReview/share';
import { editMealShare, type MealShareChange } from '@/utils/share/mealShareReview';
import type {
  MealShareEnvelope,
  MusclogShareEnvelope,
  WorkoutShareEnvelope,
} from '@/utils/share/shareEnvelope';

export type ShareEdit = (change: ReviewEdit) => void;
export type MealShareEditHandler = (change: MealShareChange) => void;

export function useShareEdit<Envelope extends MusclogShareEnvelope | null>(received: Envelope) {
  const [state, setState] = useKeyedState(
    (): { envelope: Envelope; localExerciseIds: string[]; localFoodIds: string[] } => ({
      envelope: received,
      localExerciseIds: [],
      localFoodIds: [],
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
            ...current,
            envelope: edited.envelope as Envelope,
            localExerciseIds: [...current.localExerciseIds, ...edited.pickedExerciseIds],
          };
    });

  const editMeal: MealShareEditHandler = (change) =>
    setState((current) => {
      const { envelope } = current;
      if (envelope?.kind !== 'meal') {
        return current;
      }

      const mealShare: MealShareEnvelope = envelope;
      const edited = editMealShare(mealShare, change);

      return edited.envelope === mealShare
        ? current
        : {
            ...current,
            envelope: edited.envelope as Envelope,
            localFoodIds: [...current.localFoodIds, ...edited.localFoodIds],
          };
    });

  return { ...state, edit, editMeal };
}
