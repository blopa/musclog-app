import { useKeyedState } from 'platework/src/hooks/useKeyedState';

import type { ReviewEdit } from '@/utils/planReview/model';
import { editWorkoutShare } from '@/utils/planReview/share';
import { editFoodShare, type FoodShareChange } from '@/utils/share/foodShareReview';
import { editMealShare, type MealShareChange } from '@/utils/share/mealShareReview';
import { type DayShareChange, editDayShare } from '@/utils/share/nutritionDayShareReview';
import type { MusclogShareEnvelope, ShareRow } from '@/utils/share/shareEnvelope';

export type ShareEnvelopeChange =
  | { kind: 'workout'; change: ReviewEdit }
  | { kind: 'meal'; change: MealShareChange }
  | { kind: 'nutritionDay'; change: DayShareChange }
  | { kind: 'food'; change: FoodShareChange | { type: 'useShared' } };

export type ShareEnvelopeEditHandler = (change: ShareEnvelopeChange) => void;
export type ShareEdit = (change: ReviewEdit) => void;
export type MealShareEditHandler = (change: MealShareChange) => void;
export type DayShareEditHandler = (change: DayShareChange) => void;
export type FoodShareEditHandler = (change: FoodShareChange | { type: 'useShared' }) => void;

interface EditedShare<Envelope> {
  envelope: Envelope;
  localExerciseIds: string[];
  localFoodIds: string[];
}

function liveIds(rows: readonly ShareRow[] | undefined): Set<string> {
  return new Set((rows ?? []).map((row) => String(row.id)));
}

function reconcileIds(
  existing: readonly string[],
  added: readonly string[] | undefined,
  live: ReadonlySet<string>
): string[] {
  const reconciled: string[] = [];
  const seen = new Set<string>();
  for (const id of [...existing, ...(added ?? [])]) {
    if (live.has(id) && !seen.has(id)) {
      seen.add(id);
      reconciled.push(id);
    }
  }

  return reconciled;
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
            localExerciseIds: reconcileIds(
              current.localExerciseIds,
              edited.localExerciseIds,
              liveIds(edited.envelope.records.exercises)
            ),
            localFoodIds: reconcileIds(
              current.localFoodIds,
              edited.localFoodIds,
              liveIds(edited.envelope.records.foods)
            ),
          };
    });

  const onEdit: ShareEnvelopeEditHandler = (action) => {
    if (action.kind === 'food' && action.change.type === 'useShared') {
      setState((current) => (current.envelope?.kind === 'food' ? untouched() : current));

      return;
    }

    apply((envelope) => {
      switch (action.kind) {
        case 'workout': {
          if (envelope.kind !== 'workout' && envelope.kind !== 'workoutPlan') {
            return null;
          }

          const edited = editWorkoutShare(envelope, action.change);

          return { envelope: edited.envelope, localExerciseIds: edited.pickedExerciseIds };
        }

        case 'meal':
          return envelope.kind === 'meal' ? editMealShare(envelope, action.change) : null;

        case 'nutritionDay':
          return envelope.kind === 'nutritionDay' ? editDayShare(envelope, action.change) : null;

        case 'food':
          return envelope.kind === 'food' && action.change.type !== 'useShared'
            ? editFoodShare(envelope, action.change)
            : null;
      }
    });
  };

  const edit: ShareEdit = (change) => onEdit({ kind: 'workout', change });
  const editMeal: MealShareEditHandler = (change) => onEdit({ kind: 'meal', change });
  const editDay: DayShareEditHandler = (change) => onEdit({ kind: 'nutritionDay', change });
  const editFood: FoodShareEditHandler = (change) => onEdit({ kind: 'food', change });

  return { ...state, onEdit, edit, editMeal, editDay, editFood };
}
