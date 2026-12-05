import { ExerciseGoalService } from '@/database/services/ExerciseGoalService';
import { NutritionGoalService } from '@/database/services/NutritionGoalService';
import { NutritionTargetService } from '@/database/services/NutritionTargetService';
import { SettingsService } from '@/database/services/SettingsService';
import { UserService } from '@/database/services/UserService';
import { attempt } from '@/utils/attempt';
import { bothForms } from '@/utils/coachContext/contextSources';
import { formatGoals, type GoalsInput } from '@/utils/coachContext/formatGoals';
import type { Retriever } from '@/utils/coachContext/types';

type NutritionPart = Pick<GoalsInput, 'targets' | 'eatingPhase'>;

async function readNutritionTargets(now: Date): Promise<NutritionPart> {
  const goal = await NutritionGoalService.getCurrent();
  if (!goal) {
    return { targets: null, eatingPhase: null };
  }

  const resolved = await NutritionTargetService.resolve(goal, now);

  return {
    targets: {
      calories: resolved.totalCalories,
      protein: resolved.protein,
      carbs: resolved.carbs,
      fat: resolved.fats,
      fiber: resolved.fiber,
    },
    eatingPhase: goal.eatingPhase,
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
    () => SettingsService.getIntuitiveEatingMode(),
    true
  );
  const [nutrition, person, exercise] = await Promise.all([
    intuitive
      ? Promise.resolve<NutritionPart>({ targets: null, eatingPhase: null })
      : attempt('goals.nutrition', () => readNutritionTargets(request.now), {
          targets: null,
          eatingPhase: null,
        }),
    attempt('goals.person', readPersonGoals, { fitnessGoal: null, weightGoal: null }),
    attempt('goals.exercise', readExerciseGoals, {
      oneRmGoals: [],
      consistencySessionsPerWeek: null,
    }),
  ]);
  const text = formatGoals({ units: request.units, ...nutrition, ...person, ...exercise });

  return text ? { ...text, sources: bothForms({ kind: 'goals' }) } : null;
};
