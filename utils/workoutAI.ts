import { SETTINGS } from '@/constants/settingDefinitions';
import { roundToDecimalPlaces } from 'platework/src/utils/roundDecimal';

import type { RawWorkoutTemplate } from '@/data/workoutTemplates';
import type Exercise from '@/database/models/Exercise';
import { ExerciseService } from '@/database/services/ExerciseService';
import { ExerciseSuggestionService } from '@/database/services/ExerciseSuggestionService';
import { SettingsService } from '@/database/services/SettingsService';
import { WorkoutAnalytics } from '@/database/services/WorkoutAnalytics';
import { WorkoutService } from '@/database/services/WorkoutService';
import {
  type JsonTemplateOptions,
  type PlannedExercise,
  type PlanTemplateInput,
  type PreparedWorkoutPlan,
  preparePlanFromJsonTemplate as preparePlanFromJsonTemplateHelper,
} from '@/database/services/workoutTemplatePreparation';
import { WorkoutTemplateService } from '@/database/services/WorkoutTemplateService';
import i18n from '@/lang/lang';

import type { GenerateWorkoutPlanResponse } from './coachAI';
import { isExerciseSuggestible, rankSubstitutes } from './exerciseSubstitution';
import { prompts, promptText } from './promptText';
import { trainingRules } from './rules/training';
import { kgToDisplay } from './unitConversion';
import { isBodyweightExercise, repeatSet } from './workout';
import { isWorkingSet } from './workoutSetCompletion';

export type { PreparedWorkoutPlan };

const DAY_INDEX_BY_NAME: Record<string, number> = {
  monday: 0,
  tuesday: 1,
  wednesday: 2,
  thursday: 3,
  friday: 4,
  saturday: 5,
  sunday: 6,
};

export async function prepareWorkoutPlan(
  response: GenerateWorkoutPlanResponse
): Promise<PreparedWorkoutPlan> {
  try {
    const allExercises = await ExerciseService.getAllExercises();
    const exercisesById = new Map(allExercises.map((ex) => [ex.id, ex]));
    const { exercises: suggestible, context: suggestionContext } =
      await ExerciseSuggestionService.getSuggestibleExercises(allExercises);

    const overloadExerciseIds = new Set<string>();
    const resolvedWorkouts: {
      plan: GenerateWorkoutPlanResponse['workoutPlan'][number];
      matched: {
        aiExercise: GenerateWorkoutPlanResponse['workoutPlan'][number]['exercises'][number];
        matchedExercise: Exercise;
        isBodyweight: boolean;
      }[];
    }[] = [];

    for (const plan of response.workoutPlan) {
      const matched: (typeof resolvedWorkouts)[number]['matched'] = [];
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
                !matched.some((chosen) => chosen.matchedExercise.id === candidate.exercise.id)
            )?.exercise;
        if (!matchedExercise) {
          console.warn(`[workoutAI] No allowed substitute for restricted exercise: ${exerciseId}`);
          continue;
        }

        const isBodyweight = isBodyweightExercise(matchedExercise.equipmentType);
        if (aiExercise.oneRepMaxPercentage > 0 && !isBodyweight) {
          overloadExerciseIds.add(matchedExercise.id);
        }

        matched.push({ aiExercise, matchedExercise, isBodyweight });
      }

      if (matched.length === 0) {
        console.warn(`[workoutAI] No matching exercises for plan: ${plan.title}`);
        continue;
      }

      resolvedWorkouts.push({ plan, matched });
    }

    const overloadEntries = await Promise.all(
      Array.from(overloadExerciseIds).map(
        async (id) => [id, await WorkoutAnalytics.getProgressiveOverloadData(id)] as const
      )
    );
    const overloadByExerciseId = new Map(overloadEntries);

    const planTemplates: PlanTemplateInput[] = resolvedWorkouts.map(({ plan, matched }, index) => {
      const exercises: PlannedExercise[] = matched.map(
        ({ aiExercise, matchedExercise, isBodyweight }) => {
          let weight = 0;
          if (aiExercise.oneRepMaxPercentage > 0 && !isBodyweight) {
            const dataPoints = overloadByExerciseId.get(matchedExercise.id) ?? [];
            if (dataPoints.length > 0) {
              const max1RM = Math.max(...dataPoints.map((dp) => dp.estimated1RM));
              weight = Math.round((max1RM * aiExercise.oneRepMaxPercentage) / 100);
            }
          }

          return {
            id: matchedExercise.id,
            label: matchedExercise.name ?? '',
            sets: repeatSet(aiExercise.sets, {
              reps: aiExercise.reps,
              weight,
              restTimeAfter: trainingRules.templateSetDefaults.restSeconds,
              setType: 'normal',
            }),
            isBodyweight,
          };
        }
      );

      const dayIndex = DAY_INDEX_BY_NAME[plan.recurringOnWeekDay.toLowerCase()] ?? 0;

      return {
        template: {
          name: plan.title,
          description: plan.description,
          exercises,
          selectedDays: [],
        },
        weekDays: [dayIndex],
        position: index,
      };
    });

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
  const { planName, description, templates, planData } = prepared;
  const created =
    templates.length > 0
      ? await WorkoutTemplateService.createPlanWithTemplates(
          planData ?? { name: planName, description, cycleType: 'weekly' },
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
  const units = await SettingsService.get(SETTINGS.units);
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

      const name = ex.name ?? prompts.history.unseenTurns.unknownExercise;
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
      const heading = promptText(prompts.history.unseenTurns.workoutJustCompletedData, {
        name: workoutLog.workoutName,
      });

      return `${heading}\n${jsonStr}`;
    }

    const exerciseParts = Array.from(byExercise.entries()).map(([name, setList]) => {
      const parts = setList.map((s) =>
        promptText(prompts.history.unseenTurns.repsAtWeight, {
          reps: s.reps,
          weight: s.weight,
          unit,
        })
      );
      const summary =
        setList.length === 1
          ? parts[0]
          : promptText(prompts.history.unseenTurns.setList, {
              count: setList.length,
              sets: parts.join(', '),
            });

      return `${name} (${summary})`;
    });

    const lines = [
      promptText(prompts.history.unseenTurns.workoutJustCompleted, {
        name: workoutLog.workoutName,
        duration: options.durationStr,
        volume: options.volumeStr,
      }),
      options.personalRecords > 0
        ? promptText(prompts.history.unseenTurns.personalRecords, {
            count: options.personalRecords,
          })
        : null,
      promptText(prompts.history.unseenTurns.exercisesList, {
        exercises: exerciseParts.join('; '),
      }),
      workoutLog.caloriesBurned != null && workoutLog.caloriesBurned > 0
        ? promptText(prompts.history.unseenTurns.caloriesBurned, {
            calories: workoutLog.caloriesBurned,
          })
        : null,
    ];

    return lines.filter(Boolean).join(' ');
  } catch (error) {
    console.error('[workoutAI] buildWorkoutCompletedSummaryForLLM error:', error);

    return promptText(prompts.history.unseenTurns.workoutCompletedFallback, {
      duration: options.durationStr,
      volume: options.volumeStr,
    });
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

export async function preparePlanFromJsonTemplate(
  template: RawWorkoutTemplate,
  options?: JsonTemplateOptions
): Promise<PreparedWorkoutPlan> {
  return preparePlanFromJsonTemplateHelper(template, options, (raw, opts) =>
    WorkoutTemplateService.prepareWorkoutsFromJsonTemplate(raw, opts)
  );
}
