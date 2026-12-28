import { SETTINGS } from '@/constants/settingDefinitions';
import { ExerciseGoalService } from '@/database/services/ExerciseGoalService';
import { NutritionGoalService } from '@/database/services/NutritionGoalService';
import { NutritionTargetService } from '@/database/services/NutritionTargetService';
import { SettingsService } from '@/database/services/SettingsService';
import { UserService } from '@/database/services/UserService';
import { attempt } from '@/utils/attempt';
import { formatLocalCalendarDayIso } from '@/utils/calendarDate';
import { bothForms } from '@/utils/coachContext/contextSources';
import { formatGoals, type GoalsInput } from '@/utils/coachContext/formatGoals';
import type { Retriever } from '@/utils/coachContext/types';
import { normalizeNutritionGoalTargetWeight } from '@/utils/nutritionGoalHelpers';

type NutritionPart = Pick<GoalsInput, 'targets' | 'eatingPhase' | 'bodyTargets'>;

const NO_NUTRITION: NutritionPart = { targets: null, eatingPhase: null, bodyTargets: null };

async function readNutritionTargets(now: Date): Promise<NutritionPart> {
  const goal = await NutritionGoalService.getCurrent();
  if (!goal) {
    return NO_NUTRITION;
  }

  const resolved = await attempt(
    'goals.resolveNutritionTargets',
    () => NutritionTargetService.resolve(goal, now),
    null
  );
  const weightKg = normalizeNutritionGoalTargetWeight(goal.targetWeight);
  const targetDate = goal.targetDate == null ? null : new Date(goal.targetDate);
  const bodyFatPercent = goal.targetBodyFat;

  return {
    targets: resolved
      ? {
          calories: resolved.totalCalories,
          protein: resolved.protein,
          carbs: resolved.carbs,
          fat: resolved.fats,
          fiber: resolved.fiber,
        }
      : null,
    eatingPhase: goal.eatingPhase,
    bodyTargets: {
      weightKg: weightKg != null && Number.isFinite(weightKg) ? weightKg : null,
      bodyFatPercent:
        bodyFatPercent != null &&
        Number.isFinite(bodyFatPercent) &&
        bodyFatPercent > 0 &&
        bodyFatPercent <= 100
          ? bodyFatPercent
          : null,
      date:
        targetDate && Number.isFinite(targetDate.getTime())
          ? formatLocalCalendarDayIso(targetDate)
          : null,
    },
  };
}

async function readPersonGoals(): Promise<Pick<GoalsInput, 'fitnessGoal' | 'weightGoal'>> {
  const user = await UserService.getCurrentUser();

  return { fitnessGoal: user?.fitnessGoal ?? null, weightGoal: user?.weightGoal ?? null };
}

async function readExerciseGoals(): Promise<
  Pick<GoalsInput, 'oneRmGoals' | 'consistencySessionsPerWeek'>
> {
  const goals = await ExerciseGoalService.getActiveGoals();
  const oneRmGoals = goals
    .filter((goal) => goal.goalType === '1rm' && goal.exerciseNameSnapshot)
    .map((goal) => ({
      exercise: goal.exerciseNameSnapshot ?? '',
      targetWeightKg: goal.targetWeight,
      targetDate: goal.targetDate,
    }));
  const consistency = goals.find((goal) => goal.goalType === 'consistency');

  return {
    oneRmGoals,
    consistencySessionsPerWeek: consistency?.targetSessionsPerWeek ?? null,
  };
}

export const retrieveGoals: Retriever = async (request) => {
  const intuitive = await attempt(
    'goals.intuitive',
    () => SettingsService.get(SETTINGS.intuitiveEatingMode),
    true
  );
  const [nutrition, person, exercise] = await Promise.all([
    intuitive
      ? Promise.resolve(NO_NUTRITION)
      : attempt('goals.nutrition', () => readNutritionTargets(request.now), NO_NUTRITION),
    attempt('goals.person', readPersonGoals, { fitnessGoal: null, weightGoal: null }),
    attempt('goals.exercise', readExerciseGoals, {
      oneRmGoals: [],
      consistencySessionsPerWeek: null,
    }),
  ]);
  const text = formatGoals({ units: request.units, ...nutrition, ...person, ...exercise });

  return text ? { ...text, sources: bothForms({ kind: 'goals' }) } : null;
};
