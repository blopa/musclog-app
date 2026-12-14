import { Q } from '@nozbe/watermelondb';
import { useCallback, useEffect, useState } from 'react';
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
import type { WorkoutDraft } from '@/utils/drafts/schemas';
import { handleError } from '@/utils/handleError';
import { parseProgressionRule } from '@/utils/progressionRuleSchema';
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

  const [workoutTitle, setWorkoutTitle] = useState(initialTitle ?? '');
  const [titleError, setTitleError] = useState<string | null>(null);
  const [description, setDescription] = useState('');
  const [workoutInsights, setWorkoutInsights] = useState(DEFAULT_WORKOUT_INSIGHTS_TYPE);
  const [workoutType, setWorkoutType] = useState<WorkoutType>(DEFAULT_WORKOUT_TYPE);
  const [icon, setIcon] = useState<string | undefined>(undefined);
  const [selectedDays, setSelectedDays] = useState<number[]>([]);
  const [selectedPlanIds, setSelectedPlanIds] = useState<string[]>([]);
  const [focusedField, setFocusedField] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(isEditMode);
  const [isSaving, setIsSaving] = useState(false);

  const [selectedExercises, setSelectedExercises] = useState<string[]>([]);
  const [exercises, setExercises] = useState<SelectorOption<string>[]>([]);
  const [exerciseMetadata, setExerciseMetadata] = useState<Map<string, ExerciseMetadata>>(
    new Map()
  );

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

      setWorkoutTitle(template.name ?? '');
      setDescription(template.description || '');
      setWorkoutInsights(parseWorkoutInsightsType(template.workoutInsightsType));
      setWorkoutType(isWorkoutType(template.type) ? template.type : DEFAULT_WORKOUT_TYPE);
      setIcon(template.icon ?? undefined);

      const standaloneDays = transformScheduleDays(schedule);
      setSelectedDays(standaloneDays.length > 0 ? standaloneDays : (template.weekDaysJson ?? []));
      setSelectedPlanIds(planMemberships.map((membership) => membership.planId));

      const exercisesInWorkout = await WorkoutTemplateService.convertTemplateExercisesToUI(
        templateExercises,
        sets
      );

      const exerciseOptions = transformExercisesToOptions(exercisesInWorkout, units);
      setExercises(exerciseOptions);

      const metadataMap = new Map<string, ExerciseMetadata>();
      exercisesInWorkout.forEach((ex) => {
        metadataMap.set(ex.id, extractExerciseMetadata(ex));
      });
      setExerciseMetadata(metadataMap);
    } catch (error) {
      handleError(error, 'useWorkoutForm.loadTemplate', {
        snackbarMessage: t('createWorkout.loadError'),
        consoleMessage: 'Error loading template:',
      });
    } finally {
      setIsLoading(false);
    }
  }, [isEditMode, templateId, t, units]);

  useEffect(() => {
    if (!isEditMode) {
      return;
    }

    const runLoad = () => {
      void loadTemplate();
    };

    runLoad();
  }, [isEditMode, loadTemplate]);

  const updateWorkoutTitle = useCallback((value: string) => {
    setWorkoutTitle(value);
    setTitleError(null);
  }, []);

  const toggleDay = useCallback((index: number) => {
    setSelectedDays((prevDays) => {
      if (prevDays.includes(index)) {
        return prevDays.filter((d) => d !== index);
      } else {
        return [...prevDays, index].sort();
      }
    });
  }, []);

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
    [theme, units, t]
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

  const handleExerciseOrderChange = useCallback((reorderedExercises: SelectorOption<string>[]) => {
    setExercises(reorderedExercises);
    setExerciseMetadata((prev) => updateMetadataWithGroupIds(prev, reorderedExercises));
  }, []);

  const handleDeleteExercises = useCallback((exerciseIds: string[]) => {
    setExercises((prev) => prev.filter((exercise) => !exerciseIds.includes(exercise.id)));

    setExerciseMetadata((prev) => {
      const updated = new Map(prev);
      exerciseIds.forEach((id) => updated.delete(id));
      return updated;
    });

    setSelectedExercises([]);
  }, []);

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
    [exerciseMetadata, units]
  );

  const restoreForm = useCallback(
    async (saved: WorkoutDraft) => {
      const [records, planIds] = await Promise.all([
        fetchByIds<Exercise>(
          'exercises',
          'id',
          saved.exercises.map((item) => item.id),
          Q.where('deleted_at', Q.eq(null))
        ),
        findLiveIds('workout_plans', saved.planIds),
      ]);
      const recordsById = new Map(records.map((record) => [record.id, record]));
      const restored = saved.exercises.flatMap(({ id, progression, ...rest }) => {
        const exercise = recordsById.get(id);
        const metadata: ExerciseMetadata = {
          ...rest,
          progression: parseProgressionRule(JSON.stringify(progression ?? null)),
        };

        return exercise ? [{ exercise, metadata }] : [];
      });

      setWorkoutTitle(saved.title);
      setDescription(saved.description);
      setWorkoutInsights(parseWorkoutInsightsType(saved.insights));
      setWorkoutType(isWorkoutType(saved.type) ? saved.type : DEFAULT_WORKOUT_TYPE);
      setIcon(saved.icon);
      setSelectedDays(saved.days);
      setSelectedPlanIds(saved.planIds.filter((id) => planIds.has(id)));
      setExercises(
        restored.map(({ exercise, metadata }) => ({
          ...createExerciseOption(theme, { exercise, ...metadata, units }),
          hasNotes: Boolean(metadata.notes),
        }))
      );
      setExerciseMetadata(
        new Map(restored.map(({ exercise, metadata }) => [exercise.id, metadata]))
      );
    },
    [theme, units]
  );

  const resetForm = useCallback(() => {
    setWorkoutTitle(initialTitle ?? '');
    setTitleError(null);
    setDescription('');
    setWorkoutInsights(DEFAULT_WORKOUT_INSIGHTS_TYPE);
    setWorkoutType(DEFAULT_WORKOUT_TYPE);
    setIcon(undefined);
    setSelectedDays([]);
    setSelectedPlanIds([]);
    setSelectedExercises([]);
    setExercises([]);
    setExerciseMetadata(new Map());
  }, [initialTitle]);

  return {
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
