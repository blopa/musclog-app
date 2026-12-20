import { randomUUID } from 'expo-crypto';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { ChoiceField, ToolPanel, UnitsField } from '@/components/website/tools/ToolFields';
import { useToolUnits } from '@/components/website/tools/useToolState';
import {
  newExercise,
  setMode,
  updateWorkout,
} from '@/components/website/tools/workoutBuilderModel';
import { BODY_TEXT } from '@/components/website/websiteColors';
import { LibraryPanel } from '@/components/website/workoutBuilder/LibraryPanel';
import { FIELD, FIELD_STYLE } from '@/components/website/workoutBuilder/styles';
import { WorkoutPanel } from '@/components/website/workoutBuilder/WorkoutPanel';
import type { WorkoutBuilderCatalogueItem } from '@/utils/workoutBuilder/catalogue';
import {
  WORKOUT_BUILDER_LIMITS as LIMITS,
  type WorkoutBuilderDraft,
  type WorkoutBuilderExercise,
} from '@/utils/workoutBuilder/contract';

const MODE_KEYS: Record<WorkoutBuilderDraft['mode'], string> = {
  workout: 'websiteToolWorkoutBuilder.editor.modes.workout',
  weekly: 'websiteToolWorkoutBuilder.editor.modes.weekly',
  rotation: 'websiteToolWorkoutBuilder.editor.modes.rotation',
};
const MODES = ['workout', 'weekly', 'rotation'] as const;

type WorkoutBuilderEditorProps = {
  draft: WorkoutBuilderDraft;
  onDraftChange: (next: WorkoutBuilderDraft) => void;
  exercises: readonly WorkoutBuilderCatalogueItem[];
};

export default function WorkoutBuilderEditor({
  draft,
  onDraftChange,
  exercises,
}: WorkoutBuilderEditorProps) {
  const { t } = useTranslation();
  const sectionId = useId();
  const [units, setUnits] = useToolUnits();
  const [activeId, setActiveId] = useState(draft.workouts[0].id);
  const [announcement, setAnnouncement] = useState('');
  const active = draft.workouts.find((workout) => workout.id === activeId) ?? draft.workouts[0];
  const canAddExercise = active.exercises.length < LIMITS.exercisesPerWorkout;
  const isPlan = draft.mode !== 'workout';
  const workoutName = (number: number) =>
    t('websiteToolWorkoutBuilder.editor.defaultWorkoutName', { number });
  const modeOptions = MODES.filter((mode) => mode !== 'workout' || draft.workouts.length <= 1).map(
    (mode) => ({ value: mode, label: t(MODE_KEYS[mode]) })
  );

  const addExercise = (
    source: Pick<WorkoutBuilderExercise, 'name' | 'slug' | 'equipment' | 'muscle'>
  ) => {
    if (!canAddExercise) {
      return;
    }

    onDraftChange(
      updateWorkout(draft, active.id, {
        exercises: [...active.exercises, newExercise(randomUUID(), source)],
      })
    );
    setAnnouncement(
      t('websiteToolWorkoutBuilder.editor.addedTo', {
        name: source.name,
        workout: active.name || t('websiteToolWorkoutBuilder.editor.theWorkout'),
      })
    );
  };

  return (
    <div className="grid min-w-0 gap-4 text-text-primary">
      <ToolPanel>
        <div className="grid gap-4 lg:grid-cols-[1fr_1.5fr_auto]">
          <label className="grid content-start gap-1.5 text-sm font-semibold">
            {isPlan
              ? t('websiteToolWorkoutBuilder.editor.planName')
              : t('websiteToolWorkoutBuilder.editor.workoutName')}
            <input
              className={FIELD}
              style={FIELD_STYLE}
              maxLength={LIMITS.nameLength}
              value={draft.name}
              onChange={(event) => onDraftChange({ ...draft, name: event.currentTarget.value })}
              placeholder={
                isPlan
                  ? t('websiteToolWorkoutBuilder.editor.planPlaceholder')
                  : t('websiteToolWorkoutBuilder.editor.workoutPlaceholder')
              }
            />
          </label>
          <div>
            <ChoiceField
              label={t('websiteToolWorkoutBuilder.editor.routineType')}
              value={draft.mode}
              options={modeOptions}
              onChange={(mode) => onDraftChange(setMode(draft, mode, workoutName))}
            />
            {draft.workouts.length > 1 ? (
              <p className="mt-1 text-xs" style={{ color: BODY_TEXT }}>
                {t('websiteToolWorkoutBuilder.editor.keepOne')}
              </p>
            ) : null}
          </div>
          <UnitsField units={units} onChange={setUnits} />
        </div>
      </ToolPanel>

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.8fr)_minmax(16rem,1fr)]">
        <div id={`${sectionId}-workout`} className="min-w-0 scroll-mt-24">
          <WorkoutPanel
            draft={draft}
            active={active}
            units={units}
            workoutName={workoutName}
            libraryHref={`#${sectionId}-library`}
            onDraftChange={onDraftChange}
            onSelect={setActiveId}
            onAdded={(name) =>
              setAnnouncement(t('websiteToolWorkoutBuilder.editor.added', { name }))
            }
          />
        </div>
        <div id={`${sectionId}-library`} className="min-w-0 scroll-mt-24">
          <LibraryPanel
            exercises={exercises}
            canAdd={canAddExercise}
            workoutHref={`#${sectionId}-workout`}
            onAdd={addExercise}
          />
        </div>
      </div>
      <p className="sr-only" aria-live="polite">
        {announcement}
      </p>
    </div>
  );
}
