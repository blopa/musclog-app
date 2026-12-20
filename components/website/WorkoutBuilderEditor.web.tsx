import { type KeyboardEvent, useId, useMemo, useState } from 'react';

import { ChoiceField, ToolPanel } from '@/components/website/tools/ToolFields';
import {
  BODY_TEXT,
  HEADING_TEXT,
  INPUT_BG,
  INPUT_BORDER,
} from '@/components/website/websiteColors';
import {
  type WorkoutBuilderCatalogueItem,
  type WorkoutBuilderDraft,
  type WorkoutBuilderExercise,
  type WorkoutBuilderSet,
  type WorkoutBuilderWorkout,
  WORKOUT_BUILDER_LIMITS as LIMITS,
} from '@/utils/workoutBuilder/contract';
import { displayToKg, kgToDisplay, weightUnitOverrideFor } from '@/utils/unitConversion';
import { WEEKDAY_NAMES } from '@/utils/weekdays';

const NUMBER_PATTERN = /^(?:[0-9]+(?:[.,][0-9]*)?|[.,][0-9]+)$/;
const DEFAULT_SET: WorkoutBuilderSet = { reps: 10, restSeconds: 60 };
const FIELD =
  'min-h-11 w-full min-w-0 rounded-control border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-accent-bright';
const BUTTON =
  'site-key min-h-11 rounded-control border border-border-light bg-bg-card px-3 py-2 text-sm font-semibold text-text-primary hover:border-accent-bright focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent-bright disabled:cursor-not-allowed disabled:opacity-50 aria-pressed:border-accent-bright aria-pressed:text-accent-bright';
const FIELD_STYLE = { backgroundColor: INPUT_BG, borderColor: INPUT_BORDER, color: HEADING_TEXT };
const MODE_OPTIONS: { value: WorkoutBuilderDraft['mode']; label: string }[] = [
  { value: 'workout', label: 'Single workout' },
  { value: 'weekly', label: 'Weekly plan' },
  { value: 'rotation', label: 'Rotating plan' },
];

function makeId(): string {
  return (
    globalThis.crypto?.randomUUID?.() ??
    `draft-${Date.now()}-${Math.random().toString(36).slice(2)}`
  );
}

function moveItem<T>(items: readonly T[], index: number, offset: -1 | 1): T[] {
  const next = index + offset;
  if (index < 0 || next < 0 || next >= items.length) {
    return [...items];
  }
  const reordered = [...items];
  [reordered[next], reordered[index]] = [reordered[index], reordered[next]];
  return reordered;
}

function humanize(value: string) {
  return value.replace(/[_-]+/g, ' ');
}

function displayUnits(units: WorkoutBuilderDraft['units']) {
  return units === 'kg' ? 'metric' : 'imperial';
}

function NumberInput({
  label,
  value,
  onChange,
  minimum,
  maximum,
  optional = false,
  decimal = false,
}: {
  label: string;
  value: number | undefined;
  onChange: (value: number | undefined) => void;
  minimum: number;
  maximum?: number;
  optional?: boolean;
  decimal?: boolean;
}) {
  const [editing, setEditing] = useState<string | null>(null);
  const number = editing === null ? value : Number(editing.replace(',', '.'));
  const invalid =
    editing !== null &&
    (editing.trim() === ''
      ? !optional
      : !NUMBER_PATTERN.test(editing) ||
        !Number.isFinite(number) ||
        (number ?? 0) < minimum ||
        (maximum !== undefined && (number ?? 0) > maximum) ||
        (!decimal && !Number.isInteger(number)));

  return (
    <input
      aria-label={label}
      aria-invalid={invalid || undefined}
      title={
        invalid
          ? `Enter ${maximum === undefined ? `at least ${minimum}` : `${minimum} to ${maximum}`}.`
          : undefined
      }
      className={FIELD}
      style={FIELD_STYLE}
      type="text"
      inputMode={decimal ? 'decimal' : 'numeric'}
      autoComplete="off"
      value={editing ?? (value === undefined ? '' : String(value))}
      placeholder={optional ? '—' : undefined}
      onFocus={() => setEditing(value === undefined ? '' : String(value))}
      onChange={(event) => {
        const input = event.currentTarget.value;
        setEditing(input);
        if (!input.trim()) {
          if (optional) {
            onChange(undefined);
          }
          return;
        }

        const parsed = Number(input.replace(',', '.'));
        if (
          NUMBER_PATTERN.test(input) &&
          Number.isFinite(parsed) &&
          parsed >= minimum &&
          (maximum === undefined || parsed <= maximum) &&
          (decimal || Number.isInteger(parsed))
        ) {
          onChange(parsed);
        }
      }}
      onBlur={() => setEditing(null)}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === 'Escape') {
          event.currentTarget.blur();
        }
      }}
    />
  );
}

function ItemControls({
  label,
  first,
  last,
  onMove,
  onDuplicate,
  onRemove,
}: {
  label: string;
  first: boolean;
  last: boolean;
  onMove: (direction: -1 | 1) => void;
  onDuplicate?: () => void;
  onRemove?: () => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      <button
        type="button"
        className={BUTTON}
        disabled={first}
        aria-label={`Move ${label} up`}
        onClick={() => onMove(-1)}
      >
        ↑
      </button>
      <button
        type="button"
        className={BUTTON}
        disabled={last}
        aria-label={`Move ${label} down`}
        onClick={() => onMove(1)}
      >
        ↓
      </button>
      {onDuplicate ? (
        <button
          type="button"
          className={BUTTON}
          aria-label={`Duplicate ${label}`}
          onClick={onDuplicate}
        >
          Duplicate
        </button>
      ) : null}
      {onRemove ? (
        <button type="button" className={BUTTON} aria-label={`Remove ${label}`} onClick={onRemove}>
          Remove
        </button>
      ) : null}
    </div>
  );
}

function ExerciseCard({
  exercise,
  index,
  units,
  first,
  last,
  onChange,
  onMove,
  onDuplicate,
  onRemove,
}: {
  exercise: WorkoutBuilderExercise;
  index: number;
  units: WorkoutBuilderDraft['units'];
  first: boolean;
  last: boolean;
  onChange: (exercise: WorkoutBuilderExercise) => void;
  onMove: (direction: -1 | 1) => void;
  onDuplicate?: () => void;
  onRemove: () => void;
}) {
  const updateSet = (setIndex: number, update: Partial<WorkoutBuilderSet>) =>
    onChange({
      ...exercise,
      sets: exercise.sets.map((set, index) => (index === setIndex ? { ...set, ...update } : set)),
    });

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
              .filter((value): value is string => Boolean(value))
              .map(humanize)
              .join(' · ') || 'Custom exercise'}
          </p>
        </div>
        <ItemControls
          label={exercise.name}
          first={first}
          last={last}
          onMove={onMove}
          onDuplicate={onDuplicate}
          onRemove={onRemove}
        />
      </div>
      <div className="grid grid-cols-[auto_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_auto] items-center gap-1.5 sm:gap-2">
        <span className="text-xs font-semibold">Set</span>
        <span className="text-xs font-semibold">Reps</span>
        <span className="text-xs font-semibold">
          Load ({weightUnitOverrideFor(displayUnits(units))})
        </span>
        <span className="text-xs font-semibold">Rest (s)</span>
        <span />
        {exercise.sets.map((set, setIndex) => (
          <SetRow
            key={setIndex}
            exerciseName={exercise.name}
            index={setIndex}
            set={set}
            units={units}
            onChange={(update) => updateSet(setIndex, update)}
            onRemove={
              exercise.sets.length > 1
                ? () =>
                    onChange({
                      ...exercise,
                      sets: exercise.sets.filter((_, index) => index !== setIndex),
                    })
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
            onChange({
              ...exercise,
              sets: [...exercise.sets, { ...(exercise.sets.at(-1) ?? DEFAULT_SET) }],
            })
          }
          aria-label={`Add set to ${exercise.name}`}
        >
          + Add set
        </button>
      </div>
      <details className="mt-3">
        <summary className="cursor-pointer rounded-control py-2 text-sm font-semibold focus-visible:outline focus-visible:outline-2">
          Notes and supersets{exercise.group ? ` · ${exercise.group}` : ''}
        </summary>
        <div className="grid gap-3 pt-2 sm:grid-cols-[2fr_1fr]">
          <label className="grid gap-1 text-sm font-semibold">
            Exercise notes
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
            Superset group
            <input
              className={FIELD}
              style={FIELD_STYLE}
              maxLength={20}
              placeholder="e.g. A"
              value={exercise.group ?? ''}
              onChange={(event) =>
                onChange({ ...exercise, group: event.currentTarget.value || undefined })
              }
            />
          </label>
          <p className="text-xs sm:col-span-2" style={{ color: BODY_TEXT }}>
            Give two or more exercises in this workout the same group to train them as a superset.
          </p>
        </div>
      </details>
    </section>
  );
}

function SetRow({
  exerciseName,
  index,
  set,
  units,
  onChange,
  onRemove,
}: {
  exerciseName: string;
  index: number;
  set: WorkoutBuilderSet;
  units: WorkoutBuilderDraft['units'];
  onChange: (update: Partial<WorkoutBuilderSet>) => void;
  onRemove?: () => void;
}) {
  const label = `${exerciseName}, set ${index + 1}`;
  return (
    <>
      <span className="text-center text-sm tabular-nums">{index + 1}</span>
      <NumberInput
        label={`${label}: reps`}
        value={set.reps}
        minimum={0}
        maximum={LIMITS.maxReps}
        onChange={(reps) => reps !== undefined && onChange({ reps })}
      />
      <NumberInput
        label={`${label}: load in ${weightUnitOverrideFor(displayUnits(units))}`}
        value={set.weight}
        minimum={0}
        maximum={units === 'kg' ? LIMITS.maxWeightKg : LIMITS.maxWeightLb}
        optional
        decimal
        onChange={(weight) => onChange({ weight })}
      />
      <NumberInput
        label={`${label}: rest seconds`}
        value={set.restSeconds}
        minimum={0}
        maximum={LIMITS.maxRestSeconds}
        optional
        onChange={(restSeconds) => onChange({ restSeconds })}
      />
      <button
        type="button"
        className={BUTTON}
        aria-label={`Remove ${label}`}
        disabled={!onRemove}
        onClick={onRemove}
      >
        ×
      </button>
    </>
  );
}

interface WorkoutBuilderEditorProps {
  draft: WorkoutBuilderDraft;
  onDraftChange: (next: WorkoutBuilderDraft) => void;
  exercises: readonly WorkoutBuilderCatalogueItem[];
}

export default function WorkoutBuilderEditor({
  draft,
  onDraftChange,
  exercises,
}: WorkoutBuilderEditorProps) {
  const sectionId = useId();
  const [activeId, setActiveId] = useState(draft.workouts[0]?.id);
  const [query, setQuery] = useState('');
  const [muscle, setMuscle] = useState('');
  const [equipment, setEquipment] = useState('');
  const [customName, setCustomName] = useState('');
  const [announcement, setAnnouncement] = useState('');
  const active = draft.workouts.find((workout) => workout.id === activeId) ?? draft.workouts[0];
  const activeIndex = draft.workouts.findIndex((workout) => workout.id === active?.id);
  const canAddExercise = active && active.exercises.length < LIMITS.exercisesPerWorkout;
  const catalogFilters = useMemo(
    () => ({
      equipment: Array.from(
        new Set(exercises.map((item) => item.equipment).filter(Boolean))
      ).sort(),
      muscles: Array.from(new Set(exercises.flatMap((item) => item.muscleGroups))).sort(),
    }),
    [exercises]
  );

  const results = useMemo(() => {
    const words = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
    return exercises.filter((item) => {
      if (
        (muscle && !item.muscleGroups.includes(muscle)) ||
        (equipment && item.equipment !== equipment)
      ) {
        return false;
      }
      const searchable = humanize(
        [item.name, item.equipment, ...item.muscleGroups].join(' ')
      ).toLowerCase();
      return words.every((word) => searchable.includes(word));
    });
  }, [equipment, exercises, muscle, query]);

  const updateActive = (patch: Partial<WorkoutBuilderWorkout>) =>
    onDraftChange({
      ...draft,
      workouts: draft.workouts.map((workout) =>
        workout.id === active?.id ? { ...workout, ...patch } : workout
      ),
    });

  function workoutsForMode(mode: WorkoutBuilderDraft['mode']): WorkoutBuilderWorkout[] {
    return draft.mode === 'workout' && mode !== 'workout'
      ? draft.workouts.map((workout, index) => ({
          ...workout,
          name: workout.name.trim() || draft.name.trim() || `Workout ${index + 1}`,
        }))
      : draft.workouts;
  }

  function selectMode(mode: WorkoutBuilderDraft['mode']) {
    onDraftChange({ ...draft, mode, workouts: workoutsForMode(mode) });
  }

  function selectUnits(units: WorkoutBuilderDraft['units']) {
    if (units === draft.units) {
      return;
    }
    const maximum = units === 'kg' ? LIMITS.maxWeightKg : LIMITS.maxWeightLb;
    onDraftChange({
      ...draft,
      units,
      workouts: draft.workouts.map((workout) => ({
        ...workout,
        exercises: workout.exercises.map((exercise) => ({
          ...exercise,
          sets: exercise.sets.map((set) =>
            set.weight === undefined
              ? set
              : {
                  ...set,
                  weight: Math.min(
                    maximum,
                    Math.round(
                      kgToDisplay(
                        displayToKg(set.weight, displayUnits(draft.units)),
                        displayUnits(units)
                      ) * 10000
                    ) / 10000
                  ),
                }
          ),
        })),
      })),
    });
  }

  function addWorkout(copy?: WorkoutBuilderWorkout) {
    if (draft.workouts.length >= LIMITS.workouts) {
      return;
    }

    const workout: WorkoutBuilderWorkout = {
      id: makeId(),
      name: copy
        ? `${(copy.name.trim() || 'Workout').slice(0, LIMITS.nameLength - 5)} copy`
        : `Workout ${draft.workouts.length + 1}`,
      days: [],
      exercises: copy ? copy.exercises.map((exercise) => ({ ...exercise, id: makeId() })) : [],
    };
    setActiveId(workout.id);
    onDraftChange({
      ...draft,
      mode: draft.mode === 'workout' && draft.workouts.length ? 'weekly' : draft.mode,
      workouts: [...workoutsForMode('weekly'), workout],
    });
    setAnnouncement(`Added ${workout.name}.`);
  }

  function addExercise(
    item: Pick<WorkoutBuilderExercise, 'name' | 'slug' | 'equipment' | 'muscle'>
  ) {
    if (!active || !canAddExercise) {
      return;
    }

    const exercise: WorkoutBuilderExercise = {
      ...item,
      id: makeId(),
      notes: '',
      sets: Array.from({ length: 3 }, () => ({ ...DEFAULT_SET })),
    };
    updateActive({ exercises: [...active.exercises, exercise] });
    setAnnouncement(`Added ${item.name} to ${active.name || 'the workout'}.`);
  }

  function addCatalogueExercise(item: WorkoutBuilderCatalogueItem) {
    addExercise({
      slug: item.slug,
      name: item.name.slice(0, LIMITS.nameLength),
      equipment: item.equipment,
      muscle: item.muscleGroups[0],
    });
  }

  function addCustomExercise() {
    const name = customName.trim();
    if (name && canAddExercise) {
      addExercise({ name });
      setCustomName('');
    }
  }

  function handleSearchKey(event: KeyboardEvent<HTMLInputElement>) {
    if (
      event.key === 'Enter' &&
      !event.nativeEvent.isComposing &&
      query.trim() &&
      results[0] &&
      canAddExercise
    ) {
      event.preventDefault();
      addCatalogueExercise(results[0]);
    }
  }

  return (
    <div className="grid min-w-0 gap-4 text-text-primary">
      <ToolPanel>
        <div className="grid gap-4 lg:grid-cols-[1fr_1.5fr_auto]">
          <label className="grid content-start gap-1.5 text-sm font-semibold">
            {draft.mode === 'workout' ? 'Workout name' : 'Plan name'}
            <input
              className={FIELD}
              style={FIELD_STYLE}
              maxLength={LIMITS.nameLength}
              value={draft.name}
              onChange={(event) => onDraftChange({ ...draft, name: event.currentTarget.value })}
              placeholder={draft.mode === 'workout' ? 'My workout' : 'My workout plan'}
            />
          </label>
          <div>
            {draft.workouts.length <= 1 ? (
              <ChoiceField
                label="Routine type"
                value={draft.mode}
                options={MODE_OPTIONS}
                onChange={selectMode}
              />
            ) : (
              <>
                <ChoiceField
                  label="Routine type"
                  value={draft.mode}
                  options={MODE_OPTIONS.filter((option) => option.value !== 'workout')}
                  onChange={selectMode}
                />
                <p className="mt-1 text-xs" style={{ color: BODY_TEXT }}>
                  Keep one workout to switch back to a single workout.
                </p>
              </>
            )}
          </div>
          <ChoiceField
            label="Load unit"
            value={draft.units}
            options={[
              { value: 'kg', label: weightUnitOverrideFor('metric') },
              { value: 'lb', label: weightUnitOverrideFor('imperial') },
            ]}
            onChange={selectUnits}
          />
        </div>
      </ToolPanel>

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.8fr)_minmax(16rem,1fr)]">
        <div id={`${sectionId}-workout`} className="min-w-0 scroll-mt-24">
          <ToolPanel title={draft.mode === 'workout' ? 'Your workout' : 'Workouts in this plan'}>
            {draft.mode !== 'workout' ? (
              <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Select workout">
                {draft.workouts.map((workout, index) => (
                  <button
                    type="button"
                    key={workout.id}
                    className={BUTTON}
                    aria-pressed={workout.id === active?.id}
                    onClick={() => setActiveId(workout.id)}
                  >
                    {index + 1}. {workout.name.trim() || `Workout ${index + 1}`}
                  </button>
                ))}
              </div>
            ) : null}
            {active ? (
              <>
                <a
                  className="mb-3 inline-block rounded-control px-2 py-2 text-sm font-semibold text-accent-bright underline lg:hidden"
                  href={`#${sectionId}-library`}
                >
                  Go to exercise library
                </a>
                {draft.mode !== 'workout' ? (
                  <div className="mb-4 grid gap-3">
                    <label className="grid gap-1.5 text-sm font-semibold">
                      Workout name
                      <input
                        className={FIELD}
                        style={FIELD_STYLE}
                        maxLength={LIMITS.nameLength}
                        value={active.name}
                        onChange={(event) => updateActive({ name: event.currentTarget.value })}
                        placeholder={`Workout ${activeIndex + 1}`}
                      />
                    </label>
                    <ItemControls
                      label={active.name.trim() || 'workout'}
                      first={activeIndex === 0}
                      last={activeIndex === draft.workouts.length - 1}
                      onMove={(direction) =>
                        onDraftChange({
                          ...draft,
                          workouts: moveItem(draft.workouts, activeIndex, direction),
                        })
                      }
                      onDuplicate={
                        draft.workouts.length < LIMITS.workouts
                          ? () => addWorkout(active)
                          : undefined
                      }
                      onRemove={
                        draft.workouts.length > 1
                          ? () => {
                              const workouts = draft.workouts.filter(
                                (workout) => workout.id !== active.id
                              );
                              setActiveId(workouts[Math.max(0, activeIndex - 1)]?.id);
                              onDraftChange({ ...draft, workouts });
                            }
                          : undefined
                      }
                    />
                    {draft.mode === 'weekly' ? (
                      <div role="group" aria-label="Training days" className="grid gap-2">
                        <p className="text-sm font-semibold">Training days</p>
                        <div className="flex flex-wrap gap-1.5">
                          {WEEKDAY_NAMES.map((day, value) => (
                            <button
                              key={day}
                              type="button"
                              className={BUTTON}
                              aria-label={day}
                              aria-pressed={active.days.includes(value)}
                              onClick={() =>
                                updateActive({
                                  days: active.days.includes(value)
                                    ? active.days.filter((day) => day !== value)
                                    : [...active.days, value].sort((a, b) => a - b),
                                })
                              }
                            >
                              {day.slice(0, 3)}
                            </button>
                          ))}
                        </div>
                        {active.days.length === 0 ? (
                          <p className="text-xs" style={{ color: BODY_TEXT }}>
                            No day assigned yet.
                          </p>
                        ) : null}
                      </div>
                    ) : (
                      <p className="text-sm" style={{ color: BODY_TEXT }}>
                        The app follows the workout order instead of fixed weekdays.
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
                        units={draft.units}
                        first={index === 0}
                        last={index === active.exercises.length - 1}
                        onChange={(next) =>
                          updateActive({
                            exercises: active.exercises.map((current) =>
                              current.id === next.id ? next : current
                            ),
                          })
                        }
                        onMove={(direction) =>
                          updateActive({ exercises: moveItem(active.exercises, index, direction) })
                        }
                        onDuplicate={
                          canAddExercise
                            ? () =>
                                updateActive({
                                  exercises: [
                                    ...active.exercises.slice(0, index + 1),
                                    { ...exercise, id: makeId() },
                                    ...active.exercises.slice(index + 1),
                                  ],
                                })
                            : undefined
                        }
                        onRemove={() =>
                          updateActive({
                            exercises: active.exercises.filter(
                              (current) => current.id !== exercise.id
                            ),
                          })
                        }
                      />
                    ))
                  ) : (
                    <div className="rounded-control border border-dashed border-border-light p-4">
                      <p className="font-semibold">Start with one exercise.</p>
                      <p className="mt-1 text-sm" style={{ color: BODY_TEXT }}>
                        Pick an exercise from the library or add your own. You can change the
                        suggested sets, reps and rest.
                      </p>
                    </div>
                  )}
                </div>
              </>
            ) : null}
            <button
              type="button"
              className={`${BUTTON} mt-4`}
              disabled={draft.workouts.length >= LIMITS.workouts}
              onClick={() => addWorkout()}
            >
              {draft.mode === 'workout' && active
                ? 'Make it a plan · Add workout'
                : '+ Add workout'}
            </button>
          </ToolPanel>
        </div>

        <div id={`${sectionId}-library`} className="min-w-0 scroll-mt-24">
          <ToolPanel title="Exercise library">
            <a
              className="mb-3 inline-block rounded-control px-2 py-2 text-sm font-semibold text-accent-bright underline lg:hidden"
              href={`#${sectionId}-workout`}
            >
              Back to workout
            </a>
            <label className="mb-3 grid gap-1.5 text-sm font-semibold">
              Find an exercise
              <input
                className={FIELD}
                style={FIELD_STYLE}
                type="search"
                value={query}
                onChange={(event) => setQuery(event.currentTarget.value)}
                onKeyDown={handleSearchKey}
                placeholder="Search bench press, glutes…"
              />
            </label>
            <p className="mb-2 hidden text-xs lg:block" style={{ color: BODY_TEXT }}>
              Press Enter in search to add the first match.
            </p>
            <div className="mb-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
              <select
                aria-label="Filter by muscle"
                className={`${FIELD} capitalize`}
                style={FIELD_STYLE}
                value={muscle}
                onChange={(event) => setMuscle(event.currentTarget.value)}
              >
                <option value="">All muscles</option>
                {catalogFilters.muscles.map((name) => (
                  <option value={name} key={name}>
                    {humanize(name)}
                  </option>
                ))}
              </select>
              <select
                aria-label="Filter by equipment"
                className={`${FIELD} capitalize`}
                style={FIELD_STYLE}
                value={equipment}
                onChange={(event) => setEquipment(event.currentTarget.value)}
              >
                <option value="">All equipment</option>
                {catalogFilters.equipment.map((name) => (
                  <option value={name} key={name}>
                    {humanize(name)}
                  </option>
                ))}
              </select>
            </div>
            <p className="mb-2 text-xs" style={{ color: BODY_TEXT }}>
              {results.length > 25
                ? `Showing 25 of ${results.length}. Search or filter to narrow the list.`
                : `${results.length} found.`}
            </p>
            <ul className="grid max-h-80 gap-1 overflow-y-auto pe-1">
              {results.slice(0, 25).map((item) => (
                <li key={item.slug}>
                  <button
                    type="button"
                    className={`${BUTTON} w-full text-left`}
                    disabled={!canAddExercise}
                    onClick={() => addCatalogueExercise(item)}
                    aria-label={`Add ${item.name}`}
                  >
                    <span className="block break-words">+ {item.name}</span>
                    <span
                      className="mt-0.5 block text-xs font-normal capitalize"
                      style={{ color: BODY_TEXT }}
                    >
                      {[item.equipment, item.muscleGroups[0]]
                        .filter(Boolean)
                        .map(humanize)
                        .join(' · ')}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            {!canAddExercise && active ? (
              <p className="mt-2 text-xs" style={{ color: BODY_TEXT }}>
                This workout has the maximum of {LIMITS.exercisesPerWorkout} exercises.
              </p>
            ) : null}
            <div className="mt-4 border-t border-border-light pt-3">
              <label className="grid gap-1.5 text-sm font-semibold">
                Add a custom exercise
                <input
                  className={FIELD}
                  style={FIELD_STYLE}
                  maxLength={LIMITS.nameLength}
                  value={customName}
                  onChange={(event) => setCustomName(event.currentTarget.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
                      event.preventDefault();
                      addCustomExercise();
                    }
                  }}
                  placeholder="Exercise name"
                />
              </label>
              <button
                type="button"
                className={`${BUTTON} mt-2`}
                disabled={!customName.trim() || !canAddExercise}
                onClick={addCustomExercise}
              >
                + Add custom exercise
              </button>
            </div>
          </ToolPanel>
        </div>
      </div>
      <p className="sr-only" aria-live="polite">
        {announcement}
      </p>
    </div>
  );
}
