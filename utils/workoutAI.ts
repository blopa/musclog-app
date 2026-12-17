import { Dumbbell } from 'lucide-react-native';

import { ChatService } from '@/database/services/ChatService';
import { ExerciseService } from '@/database/services/ExerciseService';
import { ExerciseSuggestionService } from '@/database/services/ExerciseSuggestionService';
import { SettingsService } from '@/database/services/SettingsService';
import { WorkoutAnalytics } from '@/database/services/WorkoutAnalytics';
import { WorkoutService } from '@/database/services/WorkoutService';
import {
  type ExerciseInWorkout,
  type PlanTemplateInput,
  WorkoutTemplateService,
} from '@/database/services/WorkoutTemplateService';
import i18n from '@/lang/lang';

import { parseLocalCalendarDate } from './calendarDate';
import type {
  CalculateVolumeResponse,
  GenerateWorkoutPlanResponse,
  ParsedWorkout,
} from './coachAI';
import { findExerciseByName } from './exerciseSearch';
import { isExerciseSuggestible, rankSubstitutes } from './exerciseSubstitution';
import { roundToDecimalPlaces } from './roundDecimal';
import { kgToDisplay } from './unitConversion';
import { isWorkingSet } from './workoutSetCompletion';

export async function processCalculateVolumeResponse(
  response: CalculateVolumeResponse,
  workoutLogId: string
): Promise<void> {
  try {
    const setUpdates = response.workoutVolume.flatMap((exercise) =>
      exercise.sets.map((set) => ({
        setId: set.setId.toString(),
        weight: set.weight,
        reps: set.reps,
      }))
    );

    if (setUpdates.length > 0) {
      await WorkoutService.updateWorkoutSets(workoutLogId, setUpdates);
    }

    await ChatService.saveMessage({
      sender: 'coach',
      message: response.messageToUser,
      context: 'exercise',
      messageType: 'text',
      summarizedMessage: response.messageToUser.substring(0, 200),
    });
  } catch (error) {
    console.error('[workoutAI] Error processing volume response:', error);
    throw error;
  }
}

export type PreparedWorkoutPlan = {
  planName: string;
  description: string;
  templates: PlanTemplateInput[];
};

export async function prepareWorkoutPlan(
  response: GenerateWorkoutPlanResponse
): Promise<PreparedWorkoutPlan> {
  try {
    const planTemplates: PlanTemplateInput[] = [];

    const allExercises = await ExerciseService.getAllExercises();
    const exercisesById = new Map(allExercises.map((ex) => [ex.id, ex]));
    const { exercises: suggestible, context: suggestionContext } =
      await ExerciseSuggestionService.getSuggestibleExercises(allExercises);

    for (const plan of response.workoutPlan) {
      const exercises: ExerciseInWorkout[] = [];
      const requestedInWorkout = new Set(
        plan.exercises.map((aiExercise) => String(aiExercise.exerciseId))
      );

      for (const aiExercise of plan.exercises) {
        const exerciseId =
          typeof aiExercise.exerciseId === 'string'
            ? aiExercise.exerciseId
            : String(aiExercise.exerciseId);

        const requestedExercise = exercisesById.get(exerciseId);
        if (!requestedExercise) {
          console.warn(`[workoutAI] Exercise not found for id: ${exerciseId}`);
          continue;
        }

        const matchedExercise = isExerciseSuggestible(requestedExercise, suggestionContext)
          ? requestedExercise
          : rankSubstitutes(requestedExercise, suggestible, suggestionContext).find(
              (candidate) =>
                candidate.sameFamily &&
                !candidate.disliked &&
                !requestedInWorkout.has(candidate.exercise.id) &&
                !exercises.some((chosen) => chosen.id === candidate.exercise.id)
            )?.exercise;
        if (!matchedExercise) {
          console.warn(`[workoutAI] No allowed substitute for restricted exercise: ${exerciseId}`);
          continue;
        }

        let weight = 0;
        if (aiExercise.oneRepMaxPercentage > 0 && matchedExercise.equipmentType !== 'bodyweight') {
          const dataPoints = await WorkoutAnalytics.getProgressiveOverloadData(matchedExercise.id);
          if (dataPoints.length > 0) {
            const max1RM = Math.max(...dataPoints.map((dp) => dp.estimated1RM));
            weight = Math.round((max1RM * aiExercise.oneRepMaxPercentage) / 100);
          }
        }

        exercises.push({
          id: matchedExercise.id,
          label: matchedExercise.name ?? '',
          description: `${aiExercise.sets}x${aiExercise.reps}`,
          icon: Dumbbell,
          iconBgColor: '',
          iconColor: '',
          sets: aiExercise.sets,
          reps: aiExercise.reps,
          weight,
          isBodyweight: matchedExercise.equipmentType === 'bodyweight',
          restTimeAfter: 60,
          setType: 'normal',
        });
      }

      if (exercises.length === 0) {
        console.warn(`[workoutAI] No matching exercises for plan: ${plan.title}`);
        continue;
      }

      const dayMap: Record<string, number> = {
        monday: 0,
        tuesday: 1,
        wednesday: 2,
        thursday: 3,
        friday: 4,
        saturday: 5,
        sunday: 6,
      };
      const dayIndex = dayMap[plan.recurringOnWeekDay.toLowerCase()] ?? 0;

      planTemplates.push({
        template: {
          name: plan.title,
          description: plan.description,
          exercises,
          selectedDays: [],
        },
        weekDays: [dayIndex],
        position: planTemplates.length,
      });
    }

    const planName = response.planTitle?.trim() || i18n.t('workouts.plans.defaultAiPlanName');

    return { planName, description: response.description, templates: planTemplates };
  } catch (error) {
    console.error('[workoutAI] Error processing workout plan:', error);
    throw error;
  }
}

export async function saveWorkoutPlan(prepared: PreparedWorkoutPlan): Promise<{
  templateIds: string[];
  description: string;
  planId: string | null;
  planName: string;
}> {
  const { planName, description, templates } = prepared;
  const created =
    templates.length > 0
      ? await WorkoutTemplateService.createPlanWithTemplates(
          { name: planName, description, cycleType: 'weekly' },
          templates
        )
      : null;

  return {
    templateIds: created?.templates.map((template) => template.id) ?? [],
    description,
    planId: created?.plan.id ?? null,
    planName,
  };
}

export async function processWorkoutPlanResponse(response: GenerateWorkoutPlanResponse) {
  return saveWorkoutPlan(await prepareWorkoutPlan(response));
}

export type WorkoutCompletedSummaryFormat = 'linguistic' | 'json';

export async function buildWorkoutCompletedSummaryForLLM(
  workoutLogId: string,
  options: {
    volumeStr: string;
    durationStr: string;
    personalRecords: number;
    weightUnit?: string;
    format?: WorkoutCompletedSummaryFormat;
  }
): Promise<string> {
  const unit = options.weightUnit ?? 'kg';
  const units = await SettingsService.getUnits();
  const toDisplay = (kg: number) => roundToDecimalPlaces(kgToDisplay(kg, units), 1);
  const format = options.format ?? 'json';
  try {
    const { workoutLog, sets, exercises } =
      await WorkoutService.getWorkoutWithDetails(workoutLogId);
    const exerciseMap = new Map(exercises.map((ex) => [ex.id, ex]));
    const byExercise = new Map<string, { reps: number; weight: number }[]>();
    for (const set of sets.filter(isWorkingSet)) {
      const ex = exerciseMap.get(set.exerciseId ?? '');
      if (!ex) {
        continue;
      }

      const name = ex.name ?? 'Exercise';
      if (!byExercise.has(name)) {
        byExercise.set(name, []);
      }

      byExercise.get(name)!.push({ reps: set.reps ?? 0, weight: toDisplay(set.weight ?? 0) });
    }

    if (format === 'json') {
      const workoutData = {
        workoutName: workoutLog.workoutName,
        duration: options.durationStr,
        totalVolume: options.volumeStr,
        personalRecords: options.personalRecords,
        caloriesBurned:
          workoutLog.caloriesBurned != null && workoutLog.caloriesBurned > 0
            ? workoutLog.caloriesBurned
            : undefined,
        exercises: Array.from(byExercise.entries()).map(([name, setList]) => ({
          name,
          sets: setList.map((s) => ({ reps: s.reps, weight: s.weight })),
        })),
      };
      const jsonStr = JSON.stringify(workoutData, null, 2);
      return `I have just completed the workout "${workoutLog.workoutName}":\n${jsonStr}`;
    }

    const exerciseParts = Array.from(byExercise.entries()).map(([name, setList]) => {
      const parts = setList.map((s) => `${s.reps} reps @ ${s.weight} ${unit}`);
      const summary =
        setList.length === 1 ? parts[0] : `${setList.length} sets: ${parts.join(', ')}`;
      return `${name} (${summary})`;
    });
    const calories =
      workoutLog.caloriesBurned != null && workoutLog.caloriesBurned > 0
        ? ` Calories burned: ${workoutLog.caloriesBurned}.`
        : '';
    const prLine =
      options.personalRecords > 0 ? ` ${options.personalRecords} new personal record(s).` : '';

    return `I have just completed the "${workoutLog.workoutName}" workout. It took me ${options.durationStr}. Total volume: ${options.volumeStr}.${prLine} Exercises: ${exerciseParts.join('; ')}.${calories}`.trim();
  } catch (error) {
    console.error('[workoutAI] buildWorkoutCompletedSummaryForLLM error:', error);
    return `I have just completed a workout. ${options.durationStr}, total volume ${options.volumeStr}.`;
  }
}

export async function prepareWorkoutDataForAI(workoutLogId: string): Promise<string> {
  try {
    const { workoutLog, sets, exercises } =
      await WorkoutService.getWorkoutWithDetails(workoutLogId);

    const exerciseMap = new Map(exercises.map((ex) => [ex.id, ex]));

    const exercisesByName = new Map<
      string,
      { sets: typeof sets; exercise: (typeof exercises)[0] }
    >();

    for (const set of sets.filter(isWorkingSet)) {
      const exercise = exerciseMap.get(set.exerciseId);
      if (!exercise) {
        continue;
      }

      const exerciseName = exercise.name;
      if (!exercisesByName.has(exerciseName)) {
        exercisesByName.set(exerciseName, { sets: [], exercise });
      }

      exercisesByName.get(exerciseName)!.sets.push(set);
    }

    const workoutData = {
      title: workoutLog.workoutName,
      date: new Date(workoutLog.startedAt).toISOString(),
      duration: workoutLog.completedAt
        ? Math.round((workoutLog.completedAt - workoutLog.startedAt) / 60000)
        : 0,
      exercises: Array.from(exercisesByName.entries()).map(([name, data]) => ({
        name,
        muscleGroup: data.exercise.muscleGroup,
        sets: data.sets.map((set) => ({
          reps: set.reps,
          weight: set.weight,
          partials: set.partials || 0,
          repsInReserve: set.repsInReserve || 0,
        })),
      })),
    };

    return JSON.stringify(workoutData);
  } catch (error) {
    console.error('[workoutAI] Error preparing workout data:', error);
    throw error;
  }
}

function parseImportedWorkoutDate(rawDate: string | undefined): Date | null {
  const trimmed = rawDate?.trim();
  if (!trimmed) {
    return null;
  }

  const parsed = /^\d{4}-\d{2}-\d{2}$/.test(trimmed)
    ? parseLocalCalendarDate(trimmed)
    : new Date(trimmed);

  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export async function processParsedWorkouts(
  workouts: ParsedWorkout[]
): Promise<{ workoutLogIds: string[]; count: number }> {
  try {
    const createdWorkoutIds: string[] = [];
    const allExercises = await ExerciseService.getAllExercises();

    for (const parsedWorkout of workouts) {
      const workoutDate = parseImportedWorkoutDate(parsedWorkout.date);
      const durationMinutes =
        typeof parsedWorkout.duration === 'number' &&
        Number.isFinite(parsedWorkout.duration) &&
        parsedWorkout.duration > 0
          ? parsedWorkout.duration
          : 0;
      const durationMs = Math.round(durationMinutes * 60_000);

      const workoutLog = await WorkoutService.startFreeWorkout(
        parsedWorkout.title || 'Imported Workout',
        `imported_${Date.now()}`
      );

      const setUpdates = [];
      let setCount = 0;

      for (const exercise of parsedWorkout.exercises) {
        const matchedExercise = findExerciseByName(allExercises, exercise.name);

        if (!matchedExercise) {
          console.warn(`[workoutAI] Exercise not found during import: ${exercise.name}`);
          continue;
        }

        for (const set of exercise.sets) {
          setCount++;
          setUpdates.push({
            setId: `new_${setCount}`,
            exerciseId: matchedExercise.id,
            reps: set.reps,
            weight: set.weight,
            completionStatus: 'performed' as const,
            isNew: true as const,
            setOrder: setCount,
          });
        }
      }

      if (setUpdates.length > 0) {
        await WorkoutService.updateWorkoutSets(workoutLog.id, setUpdates);
      }

      const result = await WorkoutService.completeWorkout(workoutLog.id);
      if (result.workoutLog) {
        if (workoutDate) {
          const startedAt = workoutDate.getTime();
          await WorkoutService.updateWorkoutMetadata(result.workoutLog.id, {
            startedAt,
            completedAt: startedAt + durationMs,
          });
        } else if (durationMs > 0 && Number.isFinite(result.workoutLog.startedAt)) {
          await WorkoutService.updateWorkoutMetadata(result.workoutLog.id, {
            startedAt: result.workoutLog.startedAt,
            completedAt: result.workoutLog.startedAt + durationMs,
          });
        }

        createdWorkoutIds.push(result.workoutLog.id);
      }
    }

    return {
      workoutLogIds: createdWorkoutIds,
      count: createdWorkoutIds.length,
    };
  } catch (error) {
    console.error('[workoutAI] Error processing parsed workouts:', error);
    throw error;
  }
}
