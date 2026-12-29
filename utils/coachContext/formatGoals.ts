import { roundToDecimalPlaces } from 'platework/src/utils/roundDecimal';

import type { Units } from '@/constants/settings';
import type { ContextText } from '@/utils/coachContext/types';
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

const HEADING = 'Goals, from the app (use only these numbers and goals):';

function whole(value: number): number {
  return Math.round(value);
}

function shortLines(input: GoalsInput): string[] {
  const lines: string[] = [];
  if (input.targets) {
    const t = input.targets;
    lines.push(
      `- Nutrition targets per day: ${whole(t.calories)} kcal, protein ${whole(t.protein)} g, carbs ${whole(t.carbs)} g net, fat ${whole(t.fat)} g, fiber ${whole(t.fiber)} g.`
    );
  }

  if (input.eatingPhase) {
    lines.push(`- Eating phase: ${input.eatingPhase}.`);
  }

  if (input.fitnessGoal) {
    lines.push(`- Fitness goal: ${input.fitnessGoal}.`);
  }

  if (input.weightGoal) {
    lines.push(`- Weight goal: ${input.weightGoal}.`);
  }

  if (input.bodyTargets) {
    const { weightKg, bodyFatPercent, date } = input.bodyTargets;
    if (weightKg != null) {
      lines.push(
        `- Target body weight: ${roundToDecimalPlaces(kgToDisplay(weightKg, input.units), 1)} ${getWeightUnit(input.units)}.`
      );
    }

    if (bodyFatPercent != null) {
      lines.push(`- Target body fat: ${roundToDecimalPlaces(bodyFatPercent, 1)}%.`);
    }

    if (date != null) {
      lines.push(`- Nutrition goal deadline: ${date}.`);
    }
  }

  return lines;
}

function exerciseGoalLines(input: GoalsInput): string[] {
  const oneRm = input.oneRmGoals.map((goal) => {
    const target =
      goal.targetWeightKg == null
        ? 'no target weight set'
        : `to ${whole(kgToDisplay(goal.targetWeightKg, input.units))} ${getWeightUnit(input.units)}`;
    const date = goal.targetDate ? `, by ${goal.targetDate}` : '';

    return `- 1RM goal: ${goal.exercise}, ${target}${date}.`;
  });
  const consistency =
    input.consistencySessionsPerWeek == null
      ? []
      : [`- Consistency goal: ${input.consistencySessionsPerWeek} sessions per week.`];

  return [...oneRm, ...consistency].slice(0, MAX_EXERCISE_GOAL_LINES);
}

export function formatGoals(input: GoalsInput): ContextText | null {
  const short = shortLines(input);
  const extra = exerciseGoalLines(input);
  if (short.length === 0 && extra.length === 0) {
    return null;
  }

  return {
    short: [HEADING, ...(short.length > 0 ? short : extra)].join('\n'),
    long: [HEADING, ...short, ...extra].join('\n'),
  };
}
