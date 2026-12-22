import { Q } from '@nozbe/watermelondb';
import { type SetStateAction, useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import type { SelectorOption } from '@/components/theme/OptionsMultiSelector/utils';
import type { WorkoutType } from '@/constants/workoutTypes';
import { DEFAULT_WORKOUT_TYPE, isWorkoutType } from '@/constants/workoutTypes';
import { ConfettiActivity } from '@/context/ConfettiInteractionsContext';
import { database } from '@/database';
import { findLiveIds } from '@/database/findLiveIds';
import Exercise from '@/database/models/Exercise';
import { fetchByIds } from '@/database/queryByIds';
import { WorkoutPlanRepository } from '@/database/repositories/WorkoutPlanRepository';
import { WorkoutTemplateService } from '@/database/services/WorkoutTemplateService';
import { useConfettiTrigger } from '@/hooks/useConfettiTrigger';
import { useFormFields } from '@/hooks/useFormFields';
import type { WorkoutDraft } from '@/utils/drafts/schemas';
import { handleError } from '@/utils/handleError';
import { toProgressionRule } from '@/utils/progressionRuleSchema';
import {
  createExerciseOption,
  type ExerciseMetadata,
  exercisesToWorkoutFormat,
  extractExerciseMetadata,
  formatExerciseListRowMeta,
  transformExercisesToOptions,
  transformScheduleDays,
  updateMetadataWithGroupIds,
  validateWorkoutTitle,
} from '@/utils/workout';
import {
  DEFAULT_WORKOUT_INSIGHTS_TYPE,
  parseWorkoutInsightsType,
  type WorkoutInsightsType,
} from '@/utils/workoutInsightsType';

import { useSettings } from './useSettings';
import { useTheme } from './useTheme';

export interface UseWorkoutFormParams {
  templateId?: string;
  onSaveSuccess?: () => void;
  initialTitle?: string;
}

export interface AddExerciseData {
  progression?: import('@/utils/progressionRuleSchema').ProgressionRule | null;
  exerciseId: string;
  sets: number;
  reps: number;
  weight: number;
  isBodyweight: boolean;
  restTimeAfter?: number;
  setType?: string;
  notes?: string;
}

type WorkoutFields = Omit<WorkoutDraft, 'exercises' | 'insights' | 'type'> & {
  insights: WorkoutInsightsType;
  type: WorkoutType;
  exercises: SelectorOption<string>[];
  metadata: Map<string, ExerciseMetadata>;
};

function blankWorkout(title: string): WorkoutFields {
  return {
    title,
    description: '',
    insights: DEFAULT_WORKOUT_INSIGHTS_TYPE,
    type: DEFAULT_WORKOUT_TYPE,
    icon: undefined,
    days: [],
    planIds: [],
    exercises: [],
    metadata: new Map(),
  };
}

export function useWorkoutForm({
  templateId,
  onSaveSuccess,
  initialTitle,
}: UseWorkoutFormParams = {}) {
  const { t } = useTranslation();
  const { triggerConfetti, showConfetti } = useConfettiTrigger();
  const { units } = useSettings();
  const theme = useTheme();
  const isEditMode = !!templateId;

  const [form, setField, setForm] = useFormFields<WorkoutFields>(() =>
    blankWorkout(initialTitle ?? '')
  );
  const {
    title: workoutTitle,
    description,
    insights: workoutInsights,
    type: workoutType,
    icon,
    days: selectedDays,
    planIds: selectedPlanIds,
    exercises,
    metadata: exerciseMetadata,
  } = form;
  const [titleError, setTitleError] = useState<string | null>(null);
  const [focusedField, setFocusedField] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(isEditMode);
  const [isSaving, setIsSaving] = useState(false);
  const [selectedExercises, setSelectedExercises] = useState<string[]>([]);

  const setDescription = useCallback((value: string) => setField('description', value), [setField]);
  const setWorkoutInsights = useCallback(
    (value: WorkoutInsightsType) => setField('insights', value),
    [setField]
  );
  const setWorkoutType = useCallback((value: WorkoutType) => setField('type', value), [setField]);
  const setIcon = useCallback((value: string | undefined) => setField('icon', value), [setField]);
  const setSelectedPlanIds = useCallback(
    (value: SetStateAction<string[]>) => setField('planIds', value),
    [setField]
  );
  const setExercises = useCallback(
    (value: SetStateAction<SelectorOption<string>[]>) => setField('exercises', value),
    [setField]
  );
  const setExerciseMetadata = useCallback(
    (value: SetStateAction<Map<string, ExerciseMetadata>>) => setField('metadata', value),
    [setField]
  );

  const draftValue = useMemo<WorkoutDraft>(() => {
    const { exercises: options, metadata, ...fields } = form;

    return {
      ...fields,
      exercises: options.flatMap(({ id }) => {
        const details = metadata.get(id);

        return details ? [{ id, ...details }] : [];
      }),
    };
  }, [form]);

  const loadTemplate = useCallback(async () => {
    if (!isEditMode || !templateId) {
      return;
    }

    setIsLoading(true);
    try {
      const [{ template, templateExercises, sets, schedule }, planMemberships] = await Promise.all([
        WorkoutTemplateService.getTemplateWithDetails(templateId),
        WorkoutPlanRepository.getMembershipsForTemplate(templateId).fetch(),
      ]);

      const standaloneDays = transformScheduleDays(schedule);
      setForm((current) => ({
        ...current,
        title: template.name ?? '',
        description: template.description || '',
        insights: parseWorkoutInsightsType(template.workoutInsightsType),
        type: isWorkoutType(template.type) ? template.type : DEFAULT_WORKOUT_TYPE,
        icon: template.icon ?? undefined,
        days: standaloneDays.length > 0 ? standaloneDays : (template.weekDaysJson ?? []),
        planIds: planMemberships.map((membership) => membership.planId),
      }));

      const exercisesInWorkout = await WorkoutTemplateService.convertTemplateExercisesToUI(
        templateExercises,
        sets
      );

      setForm((current) => ({
        ...current,
        exercises: transformExercisesToOptions(exercisesInWorkout, units),
        metadata: new Map(exercisesInWorkout.map((ex) => [ex.id, extractExerciseMetadata(ex)])),
      }));
    } catch (error) {
      handleError(error, 'useWorkoutForm.loadTemplate', {
        snackbarMessage: t('createWorkout.loadError'),
        consoleMessage: 'Error loading template:',
      });
    } finally {
      setIsLoading(false);
    }
  }, [isEditMode, templateId, t, units, setForm]);

  useEffect(() => {
    if (!isEditMode) {
      return;
    }

    const runLoad = () => {
      void loadTemplate();
    };

    runLoad();
  }, [isEditMode, loadTemplate]);

  const updateWorkoutTitle = useCallback(
    (value: string) => {
      setField('title', value);
      setTitleError(null);
    },
    [setField]
  );

  const toggleDay = useCallback(
    (index: number) => {
      setField('days', (days) =>
        days.includes(index) ? days.filter((d) => d !== index) : [...days, index].sort()
      );
    },
    [setField]
  );

  const handleAddExerciseWithMetadata = useCallback(
    async (exerciseData: AddExerciseData) => {
      try {
        const exercise = await database.get<Exercise>('exercises').find(exerciseData.exerciseId);

        const newExercise = createExerciseOption(theme, {
          exercise,
          sets: exerciseData.sets,
          reps: exerciseData.reps,
          weight: exerciseData.weight,
          isBodyweight: exerciseData.isBodyweight,
          groupId: undefined,
          units,
        });

        setExerciseMetadata((prev) => {
          const updated = new Map(prev);
          updated.set(exerciseData.exerciseId, {
            sets: exerciseData.sets,
            reps: exerciseData.reps,
            weight: exerciseData.weight,
            isBodyweight: exerciseData.isBodyweight,
            restTimeAfter: exerciseData.restTimeAfter ?? 60,
            groupId: undefined,
            setType: exerciseData.setType ?? 'normal',
            notes: exerciseData.notes,
            progression: exerciseData.progression,
          });
          return updated;
        });

        setExercises((prev) => [...prev, newExercise]);
      } catch (error) {
        handleError(error, 'useWorkoutForm.addExercise', {
          snackbarMessage: t('createWorkout.addExerciseError'),
          consoleMessage: 'Error adding exercise:',
        });
      }
    },
    [theme, units, t, setExerciseMetadata, setExercises]
  );

  const handleSave = useCallback(async () => {
    const titleValidation = validateWorkoutTitle(workoutTitle);
    if (!titleValidation.valid) {
      setTitleError(t('createWorkout.validation.titleRequiredMessage'));
      return;
    }

    setIsSaving(true);
    try {
      const exercisesInWorkout = exercisesToWorkoutFormat(exercises, exerciseMetadata);

      await WorkoutTemplateService.saveTemplate({
        templateId: isEditMode ? templateId : undefined,
        name: workoutTitle.trim(),
        description: description.trim() || undefined,
        workoutInsightsType: workoutInsights,
        type: workoutType,
        icon: icon ?? undefined,
        exercises: exercisesInWorkout,
        selectedDays,
        planIds: selectedPlanIds,
      });

      if (!isEditMode) {
        triggerConfetti(ConfettiActivity.FIRST_WORKOUT_CREATED);
      }

      onSaveSuccess?.();
    } catch (error) {
      handleError(error, 'useWorkoutForm.saveTemplate', {
        snackbarMessage: t('createWorkout.saveError'),
        consoleMessage: 'Error saving template:',
      });
    } finally {
      setIsSaving(false);
    }
  }, [
    workoutTitle,
    t,
    exercises,
    exerciseMetadata,
    isEditMode,
    templateId,
    description,
    workoutInsights,
    workoutType,
    icon,
    selectedDays,
    selectedPlanIds,
    onSaveSuccess,
    triggerConfetti,
  ]);

  const handleExerciseOrderChange = useCallback(
    (reorderedExercises: SelectorOption<string>[]) => {
      setExercises(reorderedExercises);
      setExerciseMetadata((prev) => updateMetadataWithGroupIds(prev, reorderedExercises));
    },
    [setExercises, setExerciseMetadata]
  );

  const handleDeleteExercises = useCallback(
    (exerciseIds: string[]) => {
      setExercises((prev) => prev.filter((exercise) => !exerciseIds.includes(exercise.id)));

      setExerciseMetadata((prev) => {
        const updated = new Map(prev);
        exerciseIds.forEach((id) => updated.delete(id));
        return updated;
      });

      setSelectedExercises([]);
    },
    [setExercises, setExerciseMetadata]
  );

  const handleUpdateExerciseNotes = useCallback(
    (exerciseId: string, notes: string | undefined) => {
      setExerciseMetadata((prev) => {
        const updated = new Map(prev);
        const existing = updated.get(exerciseId);
        if (existing) {
          updated.set(exerciseId, { ...existing, notes });
        }

        return updated;
      });

      setExercises((prev) =>
        prev.map((ex) => {
          if (ex.id === exerciseId) {
            const meta = exerciseMetadata.get(exerciseId);
            if (meta) {
              const row = formatExerciseListRowMeta(
                meta.sets,
                meta.reps,
                meta.weight,
                meta.isBodyweight,
                units
              );
              return {
                ...ex,
                description: row.description,
                hasNotes: Boolean(notes),
                trailingHighlight: row.trailingHighlight,
              };
            }

            return {
              ...ex,
              hasNotes: Boolean(notes),
              trailingHighlight: undefined,
            };
          }

          return ex;
        })
      );
    },
    [exerciseMetadata, units, setExerciseMetadata, setExercises]
  );

  const restoreForm = useCallback(
    async (saved: WorkoutDraft, canApply: () => boolean = () => true) => {
      const [records, planIds] = await Promise.all([
        fetchByIds<Exercise>(
          'exercises',
          'id',
          saved.exercises.map((item) => item.id),
          Q.where('deleted_at', Q.eq(null))
        ),
        findLiveIds('workout_plans', saved.planIds),
      ]);
      if (!canApply()) {
        return;
      }

      const recordsById = new Map(records.map((record) => [record.id, record]));
      const restored = saved.exercises.flatMap(({ id, progression, ...rest }) => {
        const exercise = recordsById.get(id);
        const metadata: ExerciseMetadata = {
          ...rest,
          progression: toProgressionRule(progression),
        };

        return exercise ? [{ exercise, metadata }] : [];
      });

      setForm({
        ...saved,
        insights: parseWorkoutInsightsType(saved.insights),
        type: isWorkoutType(saved.type) ? saved.type : DEFAULT_WORKOUT_TYPE,
        planIds: saved.planIds.filter((id) => planIds.has(id)),
        exercises: restored.map(({ exercise, metadata }) => ({
          ...createExerciseOption(theme, { exercise, ...metadata, units }),
          hasNotes: Boolean(metadata.notes),
        })),
        metadata: new Map(restored.map(({ exercise, metadata }) => [exercise.id, metadata])),
      });
    },
    [theme, units, setForm]
  );

  const resetForm = useCallback(() => {
    setForm(blankWorkout(initialTitle ?? ''));
    setTitleError(null);
    setSelectedExercises([]);
  }, [initialTitle, setForm]);

  return {
    draftValue,
    restoreForm,
    resetForm,
    workoutTitle,
    description,
    workoutInsights,
    workoutType,
    icon,
    selectedDays,
    selectedPlanIds,
    focusedField,
    isLoading,
    isSaving,
    selectedExercises,
    exercises,
    exerciseMetadata,
    isEditMode,

    titleError,
    setWorkoutTitle: updateWorkoutTitle,
    setDescription,
    setWorkoutInsights,
    setWorkoutType,
    setIcon,
    setSelectedPlanIds,
    setFocusedField,
    setSelectedExercises,
    setExercises,
    setExerciseMetadata,

    toggleDay,
    handleAddExerciseWithMetadata,
    handleSave,
    handleExerciseOrderChange,
    handleDeleteExercises,
    handleUpdateExerciseNotes,
    showConfetti,
  };
}
