import { roundToDecimalPlaces } from 'platework/src/utils/roundDecimal';

import type { Units } from '@/constants/settings';
import type { ContextText } from '@/utils/coachContext/types';
import { promptLabel } from '@/utils/promptLabel';
import { prompts, promptText } from '@/utils/promptText';
import { promptUnit } from '@/utils/promptUnit';
import { kgToDisplay } from '@/utils/unitConversion';
import { getWeightUnit } from '@/utils/units';

export type GoalTargets = {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
};

export type OneRmGoal = {
  exercise: string;
  targetWeightKg: number | null;
  targetDate: string | null;
};

export type BodyTargets = {
  weightKg: number | null;
  bodyFatPercent: number | null;
  date: string | null;
};

export type GoalsInput = {
  units: Units;
  targets: GoalTargets | null;
  eatingPhase: string | null;
  bodyTargets: BodyTargets | null;
  fitnessGoal: string | null;
  weightGoal: string | null;
  oneRmGoals: OneRmGoal[];
  consistencySessionsPerWeek: number | null;
};

export const MAX_EXERCISE_GOAL_LINES = 3;

function whole(value: number): number {
  return Math.round(value);
}

function shortLines(input: GoalsInput): string[] {
  const lines: string[] = [];
  if (input.targets) {
    const t = input.targets;
    lines.push(
      promptText(prompts.coachContext.goals.nutritionTargets, {
        calories: whole(t.calories),
        protein: whole(t.protein),
        carbs: whole(t.carbs),
        fat: whole(t.fat),
        fiber: whole(t.fiber),
      })
    );
  }

  if (input.eatingPhase) {
    lines.push(
      promptText(prompts.coachContext.goals.eatingPhase, {
        eatingPhase: promptLabel(prompts.userProfile.eatingPhaseLabels, input.eatingPhase),
      })
    );
  }

  if (input.fitnessGoal) {
    lines.push(
      promptText(prompts.coachContext.goals.fitnessGoal, {
        fitnessGoal: promptLabel(prompts.userProfile.fitnessGoalLabels, input.fitnessGoal),
      })
    );
  }

  if (input.weightGoal) {
    lines.push(
      promptText(prompts.coachContext.goals.weightGoal, {
        weightGoal: promptLabel(prompts.userProfile.weightGoalLabels, input.weightGoal),
      })
    );
  }

  if (input.bodyTargets) {
    const { weightKg, bodyFatPercent, date } = input.bodyTargets;
    if (weightKg != null) {
      lines.push(
        promptText(prompts.coachContext.goals.targetBodyWeight, {
          weight: roundToDecimalPlaces(kgToDisplay(weightKg, input.units), 1),
          unit: promptUnit(getWeightUnit(input.units)),
        })
      );
    }

    if (bodyFatPercent != null) {
      lines.push(
        promptText(prompts.coachContext.goals.targetBodyFat, {
          bodyFat: roundToDecimalPlaces(bodyFatPercent, 1),
        })
      );
    }

    if (date != null) {
      lines.push(promptText(prompts.coachContext.goals.nutritionDeadline, { date }));
    }
  }

  return lines;
}

function exerciseGoalLines(input: GoalsInput): string[] {
  const oneRm = input.oneRmGoals.map((goal) => {
    const target =
      goal.targetWeightKg == null
        ? prompts.coachContext.goals.noTargetWeight
        : promptText(prompts.coachContext.goals.targetWeight, {
            weight: whole(kgToDisplay(goal.targetWeightKg, input.units)),
            unit: promptUnit(getWeightUnit(input.units)),
          });
    const date = goal.targetDate
      ? promptText(prompts.coachContext.goals.byDate, { date: goal.targetDate })
      : '';

    return promptText(prompts.coachContext.goals.oneRmGoal, {
      exercise: goal.exercise,
      target,
      date,
    });
  });
  const consistency =
    input.consistencySessionsPerWeek == null
      ? []
      : [
          promptText(prompts.coachContext.goals.consistencyGoal, {
            sessions: input.consistencySessionsPerWeek,
          }),
        ];

  return [...oneRm, ...consistency].slice(0, MAX_EXERCISE_GOAL_LINES);
}

export function formatGoals(input: GoalsInput): ContextText | null {
  const short = shortLines(input);
  const extra = exerciseGoalLines(input);
  if (short.length === 0 && extra.length === 0) {
    return null;
  }

  const { heading } = prompts.coachContext.goals;

  return {
    short: [heading, ...(short.length > 0 ? short : extra)].join('\n'),
    long: [heading, ...short, ...extra].join('\n'),
  };
}
