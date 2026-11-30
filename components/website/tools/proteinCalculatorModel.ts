import type { Units } from '@/constants/settings';
import type { FitnessGoal } from '@/database/models';
import {
  bodyweightProtein,
  PROTEIN_G_PER_KG_BODYWEIGHT,
  PROTEIN_G_PER_KG_BODYWEIGHT_IN_DEFICIT,
} from '@/utils/nutritionCalculator';
import { displayToCm, displayToKg } from '@/utils/unitConversion';

import { isInRange, parseToolNumber } from './toolNumbers';

export const PROTEIN_GOALS: readonly FitnessGoal[] = [
  'hypertrophy',
  'strength',
  'general',
  'endurance',
  'weight_loss',
];

const MIN_WEIGHT_KG = 20;
const MAX_WEIGHT_KG = 400;
const MIN_HEIGHT_CM = 100;
const MAX_HEIGHT_CM = 250;

export interface ProteinInput {
  units: Units;
  weightText: string;
  heightText: string;
  goal: FitnessGoal;
  deficit: boolean;
  goalWeightText: string;
}

export type ProteinProblem = 'weight' | 'height' | 'goalWeight';

export interface ProteinPlan {
  grams: number;
  gramsPerKg: number;
  referenceWeightKg: number;
  weightKg: number;
  capped: boolean;
  raisedByDeficit: boolean;
  table: { goal: FitnessGoal; gramsPerKg: number }[];
}

export type ProteinValidation =
  { ok: true; plan: ProteinPlan } | { ok: false; problem: ProteinProblem | null };

export function proteinPlan(input: ProteinInput): ProteinValidation {
  if (input.weightText.trim() === '' || input.heightText.trim() === '') {
    return { ok: false, problem: null };
  }

  const weightDisplay = parseToolNumber(input.weightText);
  const heightDisplay = parseToolNumber(input.heightText);
  if (weightDisplay === null) {
    return { ok: false, problem: 'weight' };
  }

  if (heightDisplay === null) {
    return { ok: false, problem: 'height' };
  }

  const weightKg = displayToKg(weightDisplay, input.units);
  const heightCm = displayToCm(heightDisplay, input.units);
  if (!isInRange(weightKg, MIN_WEIGHT_KG, MAX_WEIGHT_KG)) {
    return { ok: false, problem: 'weight' };
  }

  if (!isInRange(heightCm, MIN_HEIGHT_CM, MAX_HEIGHT_CM)) {
    return { ok: false, problem: 'height' };
  }

  let goalWeightKg: number | undefined;
  if (input.goalWeightText.trim() !== '') {
    const goalDisplay = parseToolNumber(input.goalWeightText);
    const goalKg = goalDisplay === null ? null : displayToKg(goalDisplay, input.units);
    if (goalKg === null || !isInRange(goalKg, MIN_WEIGHT_KG, MAX_WEIGHT_KG)) {
      return { ok: false, problem: 'goalWeight' };
    }

    goalWeightKg = goalKg;
  }

  const weightGoal = input.deficit || input.goal === 'weight_loss' ? 'lose' : 'maintain';
  const result = bodyweightProtein(input.goal, weightKg, {
    heightCm,
    goalWeightKg,
    weightGoal,
  });

  return {
    ok: true,
    plan: {
      grams: result.grams,
      gramsPerKg: result.gramsPerKg,
      referenceWeightKg: result.referenceWeightKg,
      weightKg,
      capped: goalWeightKg === undefined && result.referenceWeightKg < weightKg,
      raisedByDeficit:
        weightGoal === 'lose' &&
        PROTEIN_G_PER_KG_BODYWEIGHT[input.goal] < PROTEIN_G_PER_KG_BODYWEIGHT_IN_DEFICIT,
      table: PROTEIN_GOALS.map((goal) => ({
        goal,
        gramsPerKg: PROTEIN_G_PER_KG_BODYWEIGHT[goal],
      })),
    },
  };
}
