import { useKeyedState } from '@/hooks/useKeyedState';
import type { ReviewEdit } from '@/utils/planReview/model';
import { editWorkoutShare } from '@/utils/planReview/share';
import { editFoodShare, type FoodShareChange } from '@/utils/share/foodShareReview';
import { editMealShare, type MealShareChange } from '@/utils/share/mealShareReview';
import { type DayShareChange, editDayShare } from '@/utils/share/nutritionDayShareReview';
import type { MusclogShareEnvelope } from '@/utils/share/shareEnvelope';

export type ShareEdit = (change: ReviewEdit) => void;
export type MealShareEditHandler = (change: MealShareChange) => void;
export type DayShareEditHandler = (change: DayShareChange) => void;
export type FoodShareEditHandler = (change: FoodShareChange | { type: 'useShared' }) => void;

interface EditedShare<Envelope> {
  envelope: Envelope;
  localExerciseIds: string[];
  localFoodIds: string[];
}

export function useShareEdit<Envelope extends MusclogShareEnvelope | null>(received: Envelope) {
  const untouched = (): EditedShare<Envelope> => ({
    envelope: received,
    localExerciseIds: [],
    localFoodIds: [],
  });
  const [state, setState] = useKeyedState(untouched, [received]);

  const apply = (
    change: (envelope: MusclogShareEnvelope) => {
      envelope: MusclogShareEnvelope;
      localExerciseIds?: string[];
      localFoodIds?: string[];
    } | null
  ) =>
    setState((current) => {
      const edited = current.envelope ? change(current.envelope) : null;

      return !edited || edited.envelope === current.envelope
        ? current
        : {
            envelope: edited.envelope as Envelope,
            localExerciseIds: [...current.localExerciseIds, ...(edited.localExerciseIds ?? [])],
            localFoodIds: [...current.localFoodIds, ...(edited.localFoodIds ?? [])],
          };
    });

  const edit: ShareEdit = (change) =>
    apply((envelope) => {
      if (envelope.kind !== 'workout' && envelope.kind !== 'workoutPlan') {
        return null;
      }

      const edited = editWorkoutShare(envelope, change);

      return { envelope: edited.envelope, localExerciseIds: edited.pickedExerciseIds };
    });

  const editMeal: MealShareEditHandler = (change) =>
    apply((envelope) => (envelope.kind === 'meal' ? editMealShare(envelope, change) : null));

  const editDay: DayShareEditHandler = (change) =>
    apply((envelope) => (envelope.kind === 'nutritionDay' ? editDayShare(envelope, change) : null));

  const editFood: FoodShareEditHandler = (change) => {
    if (change.type === 'useShared') {
      setState(untouched());

      return;
    }

    apply((envelope) => (envelope.kind === 'food' ? editFoodShare(envelope, change) : null));
  };

  return { ...state, edit, editMeal, editDay, editFood };
}
