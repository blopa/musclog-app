import { Q } from '@nozbe/watermelondb';
import convert from 'convert';

import type { Units } from '@/constants/settings';
import { DEFAULT_WORKOUT_TYPE } from '@/constants/workoutTypes';
import type { RawWorkoutTemplate } from '@/data/workoutTemplates';
import { database } from '@/database/database-instance';
import type Exercise from '@/database/models/Exercise';
import i18n from '@/lang/lang';
import { ageForCalculations } from '@/utils/ageGate';
import { joinRepRangeNote } from '@/utils/aiWorkoutPlan/repRangeNote';
import { distributeWeekDays } from '@/utils/comeback/comebackSchedule';
import { appExerciseId } from '@/utils/exerciseImage';
import { parseProgressionRule, type ProgressionRule } from '@/utils/progressionRuleSchema';
import { trainingRules } from '@/utils/rules/training';
import { roundWeightForUnits } from '@/utils/unitConversion';
import { isBodyweightExercise, repeatSet, type TemplateSetDetail } from '@/utils/workout';

import { ExerciseUserSettingsService } from './ExerciseUserSettingsService';
import { GymService } from './GymService';
import { UserMetricService } from './UserMetricService';
import { UserService } from './UserService';
import type { CreateWorkoutPlanData } from './WorkoutPlanService';

export type TemplateExerciseInput = Pick<Exercise, 'id'> & {
  sets: TemplateSetDetail[];
  isBodyweight: boolean;
  groupId?: string;
  notes?: string;
  progression?: ProgressionRule | null;
  templateExerciseId?: string;
};

export type PlannedExercise = TemplateExerciseInput & {
  label: string;
  suggestedWeightKg?: number;
};

export interface SaveTemplateData {
  templateId?: string;
  name: string;
  description?: string;
  workoutInsightsType?: string;
  type?: string;
  icon?: string;
  exercises: TemplateExerciseInput[];
  selectedDays: number[];
  planIds?: string[];
}

export interface PlanTemplateInput {
  template: Omit<SaveTemplateData, 'exercises'> & { exercises: PlannedExercise[] };
  weekDays?: number[];
  position?: number;
}

export type JsonTemplateOptions = {
  cycleType?: 'weekly';
  weekDays?: number[];
  skipSuggestedWeightsFor?: ReadonlySet<string>;
  markSuggestedWeights?: boolean;
};

export type PreparedWorkoutPlan = {
  planName: string;
  description: string;
  templates: PlanTemplateInput[];
  /** Absent for a generated plan, which is always saved as a weekly plan. */
  planData?: CreateWorkoutPlanData;
};

export type UserTrainingProfile = {
  userWeightKg: number;
  liftingExperience: string;
  age: number;
};

/** Loads and decrypts the user's training profile (body weight in kg, experience, age). */
export async function loadUserTrainingProfile(): Promise<UserTrainingProfile> {
  const [user, weightMetric] = await Promise.all([
    UserService.getCurrentUser(),
    UserMetricService.getLatest('weight'),
  ]);

  let userWeightKg = trainingRules.assumedProfile.bodyWeightKg;
  if (weightMetric) {
    const decrypted = await weightMetric.getDecrypted();
    userWeightKg =
      decrypted.unit === 'lbs'
        ? (convert(decrypted.value, 'lb').to('kg') as number)
        : decrypted.value;
  }

  return {
    userWeightKg,
    liftingExperience: user?.liftingExperience || trainingRules.assumedProfile.liftingExperience,
    age: user ? user.getAge() : ageForCalculations(undefined),
  };
}

/** Calculates an initial suggested working weight (kg) from the user's profile and exercise load. */
export function calculateSuggestedWeight(
  userWeightKg: number,
  loadMultiplier: number,
  liftingExperience: string,
  age: number,
  isBodyweight: boolean,
  units: Units
): number {
  if (isBodyweight || loadMultiplier === 0) {
    return 0;
  }

  let experienceFactor: number;
  switch (liftingExperience) {
    case 'beginner':
      experienceFactor = 0.4;
      break;
    case 'intermediate':
    case 'advanced':
      experienceFactor = 1.0;
      break;
    default:
      experienceFactor = 1.0;
  }

  let ageFactor: number;
  if (age < 35) {
    ageFactor = 1.0;
  } else if (age < 50) {
    ageFactor = 0.95;
  } else if (age < 65) {
    ageFactor = 0.9;
  } else {
    ageFactor = 0.85;
  }

  const suggestedWeightKg = userWeightKg * loadMultiplier * experienceFactor * ageFactor;

  return roundWeightForUnits(suggestedWeightKg, units);
}

/** Prepares plan metadata and workout template inputs from a raw JSON template without writing to the DB. */
export async function prepareWorkoutsFromJsonTemplate(
  rawTemplate: RawWorkoutTemplate,
  options: JsonTemplateOptions = {}
): Promise<{ planData: CreateWorkoutPlanData; templates: PlanTemplateInput[] }> {
  if (!Array.isArray(rawTemplate.exercises)) {
    throw new Error('Template exercises must be an array');
  }

  const exercises = rawTemplate.exercises.flatMap((entry) => {
    if (typeof entry !== 'object' || entry === null) {
      return [];
    }

    const { day, sets, reps, exerciseSlug } = entry;
    const exerciseId = entry.exerciseId || (exerciseSlug ? appExerciseId(exerciseSlug) : '');

    return exerciseId &&
      typeof day === 'number' &&
      typeof sets === 'number' &&
      typeof reps === 'number'
      ? [{ ...entry, exerciseId, day, sets, reps }]
      : [];
  });

  if (exercises.length === 0) {
    throw new Error('Template has no valid exercises');
  }

  const [profile, allExercises, gym] = await Promise.all([
    loadUserTrainingProfile(),
    database
      .get<Exercise>('exercises')
      .query(Q.where('deleted_at', Q.eq(null)), Q.sortBy('created_at', Q.asc))
      .fetch(),
    GymService.getActiveGym().catch(() => null),
  ]);
  const exerciseById = new Map(allExercises.map((exercise) => [exercise.id, exercise]));
  const unitsFor = await ExerciseUserSettingsService.getWeightUnitsResolver(gym);

  const exercisesByDay = new Map<number, typeof exercises>();
  exercises.forEach((exercise) => {
    const day = exercise.day;
    if (!exercisesByDay.has(day)) {
      exercisesByDay.set(day, []);
    }

    exercisesByDay.get(day)!.push(exercise);
  });

  const days = Array.from(exercisesByDay.keys()).sort((a, b) => a - b);

  const planTemplates: PlanTemplateInput[] = [];

  for (const day of days) {
    const dayExercises = exercisesByDay.get(day)!;

    const exerciseMap = new Map<string, (typeof exercises)[0]>();
    dayExercises.forEach((exercise) => {
      if (!exerciseMap.has(exercise.exerciseId)) {
        exerciseMap.set(exercise.exerciseId, exercise);
      }
    });

    const exercisesInWorkout: PlannedExercise[] = [];
    for (const [exerciseId, exerciseData] of exerciseMap) {
      const dbExercise = exerciseById.get(exerciseId);
      if (!dbExercise) {
        console.warn(`Exercise ${exerciseId} not found in database, skipping`);
        continue;
      }

      const isBodyweight = isBodyweightExercise(dbExercise.equipmentType);
      const skipSuggestedWeight = options.skipSuggestedWeightsFor?.has(exerciseId) ?? false;
      const loadMultiplier = dbExercise.loadMultiplier ?? 1.0;
      const suggestedWeight = skipSuggestedWeight
        ? 0
        : calculateSuggestedWeight(
            profile.userWeightKg,
            loadMultiplier,
            profile.liftingExperience,
            profile.age,
            isBodyweight,
            unitsFor(exerciseId)
          );
      const plannedWeight = isBodyweight ? undefined : exerciseData.weightKg;

      exercisesInWorkout.push({
        id: exerciseId,
        label: dbExercise.name ?? '',
        ...(options.markSuggestedWeights && plannedWeight === undefined
          ? { suggestedWeightKg: suggestedWeight }
          : {}),
        groupId: exerciseData.supersetGroup
          ? `${rawTemplate.title}-day-${day}-${exerciseData.supersetGroup}`
          : undefined,
        notes: joinRepRangeNote(exerciseData.reps, exerciseData.minReps, exerciseData.notes),
        sets: repeatSet(exerciseData.sets, {
          reps: exerciseData.reps,
          weight: plannedWeight ?? suggestedWeight,
          restTimeAfter:
            exerciseData.restTimeAfter ?? trainingRules.templateSetDefaults.restSeconds,
          setType: 'normal',
        }),
        isBodyweight,
        progression: parseProgressionRule(JSON.stringify(exerciseData.progression)),
      });
    }

    if (exercisesInWorkout.length === 0) {
      console.warn(`No valid exercises for day ${day}, skipping template creation`);
      continue;
    }

    const dayName = rawTemplate.dayNames?.[String(day)];
    const templateName =
      dayName ?? i18n.t('workouts.plans.defaultDayName', { day, defaultValue: `Day ${day}` });

    planTemplates.push({
      template: {
        name: templateName,
        description: rawTemplate.description,
        type: DEFAULT_WORKOUT_TYPE,
        icon: undefined,
        exercises: exercisesInWorkout,
        selectedDays: [],
      },
      position: planTemplates.length,
    });
  }

  const weekly = options.cycleType === 'weekly' && (options.weekDays?.length ?? 0) > 0;
  let inputs = planTemplates;
  if (weekly) {
    const assigned = distributeWeekDays(planTemplates.length, options.weekDays ?? []);
    inputs = planTemplates
      .map((input, index) => ({ ...input, weekDays: assigned[index] }))
      .filter((input) => input.weekDays.length > 0)
      .map((input, index) => ({ ...input, position: index }));
  }

  return {
    planData: {
      name: rawTemplate.title,
      description: rawTemplate.description,
      difficulty: rawTemplate.difficulty,
      icon: rawTemplate.icon,
      cycleType: weekly ? 'weekly' : 'rotating',
    },
    templates: inputs,
  };
}

/** Converts a raw JSON template into a {@link PreparedWorkoutPlan} ready for review. */
export async function preparePlanFromJsonTemplate(
  template: RawWorkoutTemplate,
  options?: JsonTemplateOptions,
  prepareWorkouts: typeof prepareWorkoutsFromJsonTemplate = prepareWorkoutsFromJsonTemplate
): Promise<PreparedWorkoutPlan> {
  const { planData, templates } = await prepareWorkouts(template, options);

  return { planName: planData.name, description: planData.description ?? '', templates, planData };
}
