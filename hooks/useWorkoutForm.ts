import { Q } from '@nozbe/watermelondb';
import { randomUUID } from 'expo-crypto';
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
import { trainingRules } from '@/utils/rules/training';
import {
  createExerciseOption,
  type ExerciseMetadata,
  exercisesToWorkoutFormat,
  extractExerciseMetadata,
  formatTemplateRowMeta,
  isBodyweightExercise,
  repeatSet,
  type TemplateSetDetail,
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
        if (!details) {
          return [];
        }

        const { templateExerciseId: _templateExerciseId, ...saved } = details;

        return [saved];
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

      const keyed = exercisesInWorkout.map((exercise) => ({ key: randomUUID(), exercise }));
      setForm((current) => ({
        ...current,
        exercises: transformExercisesToOptions(keyed, units),
        metadata: new Map(
          keyed.map(({ key, exercise }) => [key, extractExerciseMetadata(exercise)])
        ),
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

        const key = randomUUID();
        const metadata: ExerciseMetadata = {
          exerciseId: exerciseData.exerciseId,
          sets: repeatSet(exerciseData.sets, {
            reps: exerciseData.reps,
            weight: exerciseData.weight,
            restTimeAfter:
              exerciseData.restTimeAfter ?? trainingRules.templateSetDefaults.restSeconds,
            setType: exerciseData.setType ?? 'normal',
          }),
          isBodyweight: exerciseData.isBodyweight,
          notes: exerciseData.notes,
          progression: exerciseData.progression,
        };
        const newExercise = createExerciseOption(theme, { key, exercise, metadata, units });

        setExerciseMetadata((prev) => new Map(prev).set(key, metadata));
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

  const updateExercise = useCallback(
    (key: string, patch: Partial<ExerciseMetadata>) => {
      setForm((current) => {
        const existing = current.metadata.get(key);
        if (!existing) {
          return current;
        }

        const next = { ...existing, ...patch };
        const row = formatTemplateRowMeta(next, units);

        return {
          ...current,
          metadata: new Map(current.metadata).set(key, next),
          exercises: current.exercises.map((option) =>
            option.id === key
              ? {
                  ...option,
                  description: row.description,
                  trailingHighlight: row.trailingHighlight,
                  hasNotes: Boolean(next.notes),
                }
              : option
          ),
        };
      });
    },
    [units, setForm]
  );

  const updateExerciseSets = useCallback(
    (key: string, sets: TemplateSetDetail[]) => updateExercise(key, { sets }),
    [updateExercise]
  );

  const swapExercise = useCallback(
    async (key: string, exerciseId: string) => {
      try {
        const exercise = await database.get<Exercise>('exercises').find(exerciseId);

        setForm((current) => {
          const existing = current.metadata.get(key);
          if (!existing || existing.exerciseId === exerciseId) {
            return current;
          }

          const next: ExerciseMetadata = {
            ...existing,
            exerciseId,
            isBodyweight: isBodyweightExercise(exercise.equipmentType),
            sets: existing.sets.map((set) => ({ ...set, weight: 0 })),
            progression: null,
          };
          const option = createExerciseOption(theme, { key, exercise, metadata: next, units });

          return {
            ...current,
            metadata: new Map(current.metadata).set(key, next),
            exercises: current.exercises.map((item) =>
              item.id === key ? { ...option, groupId: item.groupId } : item
            ),
          };
        });
      } catch (error) {
        handleError(error, 'useWorkoutForm.swapExercise', {
          snackbarMessage: t('createWorkout.addExerciseError'),
        });
      }
    },
    [theme, units, t, setForm]
  );

  const restoreForm = useCallback(
    async (saved: WorkoutDraft, canApply: () => boolean = () => true) => {
      const [records, planIds] = await Promise.all([
        fetchByIds<Exercise>(
          'exercises',
          'id',
          saved.exercises.map((item) => item.exerciseId),
          Q.where('deleted_at', Q.eq(null))
        ),
        findLiveIds('workout_plans', saved.planIds),
      ]);
      if (!canApply()) {
        return;
      }

      const recordsById = new Map(records.map((record) => [record.id, record]));
      const restored = saved.exercises.flatMap(({ progression, ...rest }) => {
        const exercise = recordsById.get(rest.exerciseId);
        const metadata: ExerciseMetadata = {
          ...rest,
          progression: toProgressionRule(progression),
        };

        return exercise ? [{ key: randomUUID(), exercise, metadata }] : [];
      });

      setForm({
        ...saved,
        insights: parseWorkoutInsightsType(saved.insights),
        type: isWorkoutType(saved.type) ? saved.type : DEFAULT_WORKOUT_TYPE,
        planIds: saved.planIds.filter((id) => planIds.has(id)),
        exercises: restored.map(({ key, exercise, metadata }) =>
          createExerciseOption(theme, { key, exercise, metadata, units })
        ),
        metadata: new Map(restored.map(({ key, metadata }) => [key, metadata])),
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
    updateExercise,
    updateExerciseSets,
    swapExercise,
    showConfetti,
  };
}
