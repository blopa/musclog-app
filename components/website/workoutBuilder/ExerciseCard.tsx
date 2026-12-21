import { useTranslation } from 'react-i18next';

import {
  DEFAULT_SET,
  displayWeight,
  humanize,
  maxDisplayWeight,
  weightKgFromDisplay,
} from '@/components/website/tools/workoutBuilderModel';
import { BODY_TEXT } from '@/components/website/websiteColors';
import type { Units } from '@/constants/settings';
import {
  WORKOUT_BUILDER_LIMITS as LIMITS,
  type WorkoutBuilderExercise,
  type WorkoutBuilderSet,
} from '@/utils/workoutBuilder/contract';

import { ItemControls } from './ItemControls';
import { NumberInput } from './NumberInput';
import { BUTTON, FIELD, FIELD_STYLE } from './styles';

type ExerciseCardProps = {
  exercise: WorkoutBuilderExercise;
  index: number;
  units: Units;
  first: boolean;
  last: boolean;
  onChange: (exercise: WorkoutBuilderExercise) => void;
  onMove: (direction: -1 | 1) => void;
  onDuplicate?: () => void;
  onRemove: () => void;
};

export function ExerciseCard({
  exercise,
  index,
  units,
  first,
  last,
  onChange,
  onMove,
  onDuplicate,
  onRemove,
}: ExerciseCardProps) {
  const { t } = useTranslation(undefined, { keyPrefix: 'websiteToolWorkoutBuilder.exercise' });
  const { t: unitLabel } = useTranslation(undefined, { keyPrefix: 'websiteTools.units' });
  const unit = units === 'metric' ? unitLabel('kg') : unitLabel('lb');
  const changeSets = (sets: WorkoutBuilderSet[]) => onChange({ ...exercise, sets });

  return (
    <section
      className="rounded-control border border-border-light p-3 sm:p-4"
      aria-label={exercise.name}
    >
      <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="break-words font-bold text-text-primary">
            {index + 1}. {exercise.name}
          </h3>
          <p className="text-xs capitalize" style={{ color: BODY_TEXT }}>
            {[exercise.equipment, exercise.muscle]
              .flatMap((value) => (value ? [humanize(value)] : []))
              .join(' · ') || t('custom')}
          </p>
        </div>
        <ItemControls
          name={exercise.name}
          first={first}
          last={last}
          onMove={onMove}
          onDuplicate={onDuplicate}
          onRemove={onRemove}
        />
      </div>
      <div className="grid grid-cols-[auto_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_auto] items-center gap-1.5 sm:gap-2">
        <span className="text-xs font-semibold">{t('set')}</span>
        <span className="text-xs font-semibold">{t('reps')}</span>
        <span className="text-xs font-semibold">{t('load', { unit })}</span>
        <span className="text-xs font-semibold">{t('rest')}</span>
        <span />
        {exercise.sets.map((set, setIndex) => (
          <SetRow
            key={setIndex}
            exerciseName={exercise.name}
            index={setIndex}
            set={set}
            units={units}
            unit={unit}
            onChange={(patch) =>
              changeSets(
                exercise.sets.map((current, position) =>
                  position === setIndex ? { ...current, ...patch } : current
                )
              )
            }
            onRemove={
              exercise.sets.length > 1
                ? () => changeSets(exercise.sets.filter((_, position) => position !== setIndex))
                : undefined
            }
          />
        ))}
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        <button
          type="button"
          className={BUTTON}
          disabled={exercise.sets.length >= LIMITS.setsPerExercise}
          onClick={() =>
            changeSets([...exercise.sets, { ...(exercise.sets.at(-1) ?? DEFAULT_SET) }])
          }
          aria-label={t('addSetTo', { name: exercise.name })}
        >
          {t('addSet')}
        </button>
      </div>
      <details className="mt-3">
        <summary className="cursor-pointer rounded-control py-2 text-sm font-semibold focus-visible:outline focus-visible:outline-2">
          {t('notesAndSupersets')}
          {exercise.group ? ` · ${exercise.group}` : ''}
        </summary>
        <div className="grid gap-3 pt-2 sm:grid-cols-[2fr_1fr]">
          <label className="grid gap-1 text-sm font-semibold">
            {t('notes')}
            <textarea
              className={FIELD}
              style={FIELD_STYLE}
              rows={2}
              maxLength={LIMITS.notesLength}
              value={exercise.notes}
              onChange={(event) => onChange({ ...exercise, notes: event.currentTarget.value })}
            />
          </label>
          <label className="grid gap-1 text-sm font-semibold">
            {t('superset')}
            <input
              className={FIELD}
              style={FIELD_STYLE}
              maxLength={LIMITS.groupLength}
              placeholder={t('supersetPlaceholder')}
              value={exercise.group ?? ''}
              onChange={(event) =>
                onChange({ ...exercise, group: event.currentTarget.value || undefined })
              }
            />
          </label>
          <p className="text-xs sm:col-span-2" style={{ color: BODY_TEXT }}>
            {t('supersetHelp')}
          </p>
        </div>
      </details>
    </section>
  );
}

type SetRowProps = {
  exerciseName: string;
  index: number;
  set: WorkoutBuilderSet;
  units: Units;
  unit: string;
  onChange: (patch: Partial<WorkoutBuilderSet>) => void;
  onRemove?: () => void;
};

function SetRow({ exerciseName, index, set, units, unit, onChange, onRemove }: SetRowProps) {
  const { t } = useTranslation(undefined, { keyPrefix: 'websiteToolWorkoutBuilder' });
  const label = t('exercise.setLabel', { name: exerciseName, number: index + 1 });

  return (
    <>
      <span className="text-center text-sm tabular-nums">{index + 1}</span>
      <NumberInput
        label={t('exercise.repsLabel', { set: label })}
        value={set.reps}
        minimum={0}
        maximum={LIMITS.maxReps}
        onChange={(reps) => reps !== undefined && onChange({ reps })}
      />
      <NumberInput
        label={t('exercise.loadLabel', { set: label, unit })}
        value={displayWeight(set.weightKg, units)}
        minimum={0}
        maximum={maxDisplayWeight(units)}
        optional
        decimal
        onChange={(weight) => onChange({ weightKg: weightKgFromDisplay(weight, units) })}
      />
      <NumberInput
        label={t('exercise.restLabel', { set: label })}
        value={set.restSeconds}
        minimum={0}
        maximum={LIMITS.maxRestSeconds}
        optional
        onChange={(restSeconds) => onChange({ restSeconds })}
      />
      <button
        type="button"
        className={BUTTON}
        aria-label={t('item.removeName', { name: label })}
        disabled={!onRemove}
        onClick={onRemove}
      >
        ×
      </button>
    </>
  );
}
