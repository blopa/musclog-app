import { randomUUID } from 'expo-crypto';
import { useTranslation } from 'react-i18next';

import { ToolPanel } from '@/components/website/tools/ToolFields';
import {
  addWorkout,
  cloneExercise,
  duplicateItem,
  moveItem,
  toggleDay,
  updateWorkout,
  weekdayName,
  withoutItem,
  type WorkoutName,
} from '@/components/website/tools/workoutBuilderModel';
import { BODY_TEXT } from '@/components/website/websiteColors';
import type { Units } from '@/constants/settings';
import {
  WORKOUT_BUILDER_LIMITS as LIMITS,
  type WorkoutBuilderDraft,
  type WorkoutBuilderWorkout,
} from '@/utils/workoutBuilder/contract';

import { ExerciseCard } from './ExerciseCard';
import { ItemControls } from './ItemControls';
import { BUTTON, FIELD, FIELD_STYLE } from './styles';

type WorkoutPanelProps = {
  draft: WorkoutBuilderDraft;
  active: WorkoutBuilderWorkout;
  units: Units;
  workoutName: WorkoutName;
  libraryHref: string;
  onDraftChange: (next: WorkoutBuilderDraft) => void;
  onSelect: (workoutId: string) => void;
  onAdded: (name: string) => void;
};

export function WorkoutPanel({
  draft,
  active,
  units,
  workoutName,
  libraryHref,
  onDraftChange,
  onSelect,
  onAdded,
}: WorkoutPanelProps) {
  const { i18n, t } = useTranslation(undefined, {
    keyPrefix: 'websiteToolWorkoutBuilder.editor',
  });
  const language = i18n.resolvedLanguage ?? i18n.language;
  const isPlan = draft.mode !== 'workout';
  const activeIndex = draft.workouts.findIndex((workout) => workout.id === active.id);
  const hasRoom = draft.workouts.length < LIMITS.workouts;
  const canDuplicateExercise = active.exercises.length < LIMITS.exercisesPerWorkout;
  const update = (patch: Partial<WorkoutBuilderWorkout>) =>
    onDraftChange(updateWorkout(draft, active.id, patch));

  const add = (copy?: WorkoutBuilderWorkout) => {
    const workout: WorkoutBuilderWorkout = {
      id: randomUUID(),
      name: copy
        ? t('copyName', {
            name: (copy.name.trim() || workoutName(activeIndex + 1)).slice(
              0,
              LIMITS.nameLength - 12
            ),
          }).slice(0, LIMITS.nameLength)
        : workoutName(draft.workouts.length + 1),
      days: [],
      exercises: copy
        ? copy.exercises.map((exercise) => cloneExercise(exercise, randomUUID()))
        : [],
    };
    onSelect(workout.id);
    onDraftChange(addWorkout(draft, workout, workoutName));
    onAdded(workout.name);
  };

  const remove = () => {
    const workouts = withoutItem(draft.workouts, active.id);
    onSelect(workouts[Math.max(0, activeIndex - 1)].id);
    onDraftChange({ ...draft, workouts });
  };

  return (
    <ToolPanel title={isPlan ? t('planWorkouts') : t('yourWorkout')}>
      {isPlan ? (
        <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label={t('selectWorkout')}>
          {draft.workouts.map((workout, index) => (
            <button
              type="button"
              key={workout.id}
              className={BUTTON}
              aria-pressed={workout.id === active.id}
              onClick={() => onSelect(workout.id)}
            >
              {index + 1}. {workout.name.trim() || workoutName(index + 1)}
            </button>
          ))}
        </div>
      ) : null}
      <a
        className="mb-3 inline-block rounded-control px-2 py-2 text-sm font-semibold text-accent-bright underline lg:hidden"
        href={libraryHref}
      >
        {t('goToLibrary')}
      </a>
      {isPlan ? (
        <div className="mb-4 grid gap-3">
          <label className="grid gap-1.5 text-sm font-semibold">
            {t('workoutName')}
            <input
              className={FIELD}
              style={FIELD_STYLE}
              maxLength={LIMITS.nameLength}
              value={active.name}
              onChange={(event) => update({ name: event.currentTarget.value })}
              placeholder={workoutName(activeIndex + 1)}
            />
          </label>
          <ItemControls
            name={active.name.trim() || workoutName(activeIndex + 1)}
            first={activeIndex === 0}
            last={activeIndex === draft.workouts.length - 1}
            onMove={(direction) =>
              onDraftChange({
                ...draft,
                workouts: moveItem(draft.workouts, active.id, direction),
              })
            }
            onDuplicate={hasRoom ? () => add(active) : undefined}
            onRemove={draft.workouts.length > 1 ? remove : undefined}
          />
          {draft.mode === 'weekly' ? (
            <div role="group" aria-label={t('trainingDays')} className="grid gap-2">
              <p className="text-sm font-semibold">{t('trainingDays')}</p>
              <div className="flex flex-wrap gap-1.5">
                {Array.from({ length: 7 }, (_, day) => (
                  <button
                    key={day}
                    type="button"
                    className={BUTTON}
                    aria-label={weekdayName(day, language, 'long')}
                    aria-pressed={active.days.includes(day)}
                    onClick={() => update({ days: toggleDay(active.days, day) })}
                  >
                    {weekdayName(day, language, 'short')}
                  </button>
                ))}
              </div>
              {active.days.length === 0 ? (
                <p className="text-xs" style={{ color: BODY_TEXT }}>
                  {t('noDay')}
                </p>
              ) : null}
            </div>
          ) : (
            <p className="text-sm" style={{ color: BODY_TEXT }}>
              {t('followsOrder')}
            </p>
          )}
        </div>
      ) : null}
      <div className="grid gap-3">
        {active.exercises.length ? (
          active.exercises.map((exercise, index) => (
            <ExerciseCard
              key={exercise.id}
              exercise={exercise}
              index={index}
              units={units}
              first={index === 0}
              last={index === active.exercises.length - 1}
              onChange={(next) =>
                update({
                  exercises: active.exercises.map((current) =>
                    current.id === next.id ? next : current
                  ),
                })
              }
              onMove={(direction) =>
                update({ exercises: moveItem(active.exercises, exercise.id, direction) })
              }
              onDuplicate={
                canDuplicateExercise
                  ? () =>
                      update({
                        exercises: duplicateItem(active.exercises, exercise.id, randomUUID()),
                      })
                  : undefined
              }
              onRemove={() => update({ exercises: withoutItem(active.exercises, exercise.id) })}
            />
          ))
        ) : (
          <div className="rounded-control border border-dashed border-border-light p-4">
            <p className="font-semibold">{t('emptyTitle')}</p>
            <p className="mt-1 text-sm" style={{ color: BODY_TEXT }}>
              {t('emptyBody')}
            </p>
          </div>
        )}
      </div>
      <button type="button" className={`${BUTTON} mt-4`} disabled={!hasRoom} onClick={() => add()}>
        {isPlan ? t('addWorkout') : t('makePlan')}
      </button>
    </ToolPanel>
  );
}
