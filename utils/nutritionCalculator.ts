import convert from 'convert';
import { differenceInCalendarDays } from 'date-fns';

import { NutritionGoals } from '@/components/NutritionGoalsBody';
import { CALORIES_FOR_CARBS, CALORIES_FOR_FAT, CALORIES_FOR_PROTEIN } from '@/constants/nutrition';
import type {
  EatingPhase,
  FitnessGoal,
  Gender,
  LiftingExperience,
  WeightGoal,
} from '@/database/models';
import { nutritionRules } from '@/utils/rules/nutrition';

import { localDayKeyPlusCalendarDays, localDayStartFromUtcMs } from './calendarDate';

export interface NutritionCalculatorInput {
  gender: Gender;
  weightKg: number;
  heightCm: number;
  age: number;
  activityLevel: 1 | 2 | 3 | 4 | 5;
  weightGoal: WeightGoal;
  fitnessGoal: FitnessGoal;
  liftingExperience: LiftingExperience;
  bodyFatPercent?: number;

  historicalTotalCalories?: number;
  historicalTotalDays?: number;
  historicalWeightChangeDays?: number;
  historicalInitialWeightKg?: number;
  historicalFinalWeightKg?: number;
  historicalInitialFatPercent?: number;
  historicalFinalFatPercent?: number;
  disableMinimumCalories?: boolean;
}

export interface NutritionPlan {
  bmr: number;
  tdee: number;
  targetCalories: number;
  protein: number;
  carbs: number;
  fats: number;
  proteinPct: number;
  carbsPct: number;
  fatsPct: number;
  goalLabel: string;
  weeklyWeightChangeKg: number;
  projectedWeightKg: number;
  projectionDays: number;
  currentWeightKg: number;
  minTargetCalories?: number;
  maxTargetCalories?: number;
  targetBodyFat?: number;
  targetBMI?: number;
  targetFFMI?: number;
  liftingExperience?: LiftingExperience;
  goalDate?: Date;
  dailyCalorieDeficit?: number;
  dailyCalorieSurplus?: number;
  estimatedFatChangeKg?: number;
  estimatedLeanChangeKg?: number;
}

export const RMR_LEAN_KCAL_PER_KG = 13.0;
export const RMR_FAT_KCAL_PER_KG = 4.5;

export const ADAPTIVE_THERMOGENESIS_KCAL_PER_KG = 20.0;

export const MIN_CALORIES_FEMALE = nutritionRules.minCalories.female;
export const MIN_CALORIES_MALE = nutritionRules.minCalories.male;

function getGenderMinCalories(gender: Gender): number {
  // eslint-disable-next-line @typescript-eslint/switch-exhaustiveness-check
  switch (gender) {
    case 'female':
      return MIN_CALORIES_FEMALE;
    case 'male':
      return MIN_CALORIES_MALE;
    default:
      return (MIN_CALORIES_FEMALE + MIN_CALORIES_MALE) / 2;
  }
}

export function getMinCalories(gender: Gender, bmr?: number): number {
  const genderFloor = getGenderMinCalories(gender);
  const bmrFloor = bmr !== undefined ? bmr * nutritionRules.minCalories.bmrShare : 0;
  return Math.round(Math.max(genderFloor, bmrFloor));
}

export function eatingPhaseToWeightGoal(eatingPhase: EatingPhase): WeightGoal {
  switch (eatingPhase) {
    case 'cut':
      return 'lose';
    case 'bulk':
      return 'gain';
    case 'maintain':
    default:
      return 'maintain';
  }
}

const PROJECTION_DAYS = 90;

// https://www.google.com/books/edition/The_Nutritionist/olIsBgAAQBAJ?hl=en&gbpv=1&pg=PA148&printsec=frontcover - 1% other, 5% water, 8% protein, 86% fat.
// https://www.sciencedirect.com/science/article/pii/S2212877815000599/#sectitle0050 - efficiency to build fat is ~77%.
// Established thermodynamic model for human adipose tissue:
// ~13% water/trace, 2% protein, 85% lipid.
// Thermodynamic efficiency to build fat from a standard dietary surplus is ~87.4% (7730 / 8840).
const CALORIES_STORED_KG_FAT = 7730;
const CALORIES_BUILD_KG_FAT = 8840;

// https://www.google.com/books/edition/The_Nutritionist/olIsBgAAQBAJ?hl=en&gbpv=1&pg=PA148&printsec=frontcover - 2% fat, 4% other, 24% protein, 70% water.
// https://www.ncbi.nlm.nih.gov/pmc/articles/PMC8387577/#sec-10title - efficiency to build muscle is ~48%.
// Established thermodynamic model for human skeletal muscle:
// ~75% water/glycogen/trace, 20% protein, 5% intramuscular lipid.
// Thermodynamic efficiency to build muscle is ~32.05% (1250 / 3900).
const CALORIES_STORED_KG_MUSCLE = 1250;
const CALORIES_BUILD_KG_MUSCLE = 3900;

const RHO_FAT_KCAL_PER_KG = 39.5 * 239;
const RHO_LEAN_KCAL_PER_KG = 7.6 * 239;
export const FORBES_C_FEMALE = 10.4;

export const FORBES_C_MALE = 13.8;

function getForbesC(gender?: Gender): number {
  if (gender === 'male') {
    return FORBES_C_MALE;
  }

  if (gender === 'female') {
    return FORBES_C_FEMALE;
  }

  return (FORBES_C_MALE + FORBES_C_FEMALE) / 2;
}

export function getGainFatFraction(liftingExperience?: LiftingExperience): number {
  // eslint-disable-next-line @typescript-eslint/switch-exhaustiveness-check
  switch (liftingExperience) {
    case 'beginner':
      return 0.4;
    case 'advanced':
      return 0.6;
    case 'intermediate':
    default:
      return 0.5;
  }
}

export function getEffectiveKcalPerKgGain(liftingExperience?: LiftingExperience): number {
  const fatFraction = getGainFatFraction(liftingExperience);
  return fatFraction * CALORIES_BUILD_KG_FAT + (1 - fatFraction) * CALORIES_BUILD_KG_MUSCLE;
}

function lambertW(z: number): number {
  if (z < -1 / Math.E) {
    return NaN;
  }

  if (z === 0) {
    return 0;
  }

  let w = z < 1 ? z : Math.log(z);
  for (let i = 0; i < 30; i++) {
    const ew = Math.exp(w);
    const f = w * ew - z;
    if (Math.abs(f) < 1e-10) {
      return w;
    }

    const fp = ew * (w + 1);
    w = w - f / fp;
  }

  return w;
}

function forbesDeltaLeanFraction(
  initialFatMassKg: number,
  deltaWeightKg: number,
  gender?: Gender
): number | null {
  if (deltaWeightKg >= 0 || initialFatMassKg <= 0) {
    return null;
  }

  const forbesC = getForbesC(gender);
  const arg =
    (1 / forbesC) *
    Math.exp(deltaWeightKg / forbesC) *
    initialFatMassKg *
    Math.exp(initialFatMassKg / forbesC);

  const w = lambertW(arg);
  if (Number.isNaN(w)) {
    return null;
  }

  return 1 + initialFatMassKg / deltaWeightKg - (forbesC / deltaWeightKg) * w;
}

export function getEffectiveKcalPerKgWeightLoss(
  initialFatMassKg: number,
  deltaWeightKg: number,
  gender?: Gender,
  clampCalories: boolean = true
): number {
  if (deltaWeightKg >= 0 || initialFatMassKg <= 0) {
    return RHO_FAT_KCAL_PER_KG;
  }

  const leanFraction = forbesDeltaLeanFraction(initialFatMassKg, deltaWeightKg, gender);
  if (leanFraction === null) {
    return DEFAULT_KCAL_PER_KG_LOSS;
  }

  const effective = RHO_FAT_KCAL_PER_KG * (1 - leanFraction) + RHO_LEAN_KCAL_PER_KG * leanFraction;

  if (!clampCalories) {
    return effective;
  }

  return Math.max(1000, Math.min(9500, effective));
}

export const DEFAULT_KCAL_PER_KG_LOSS = 7700;

function fatMassKg(weightKg: number, bodyFatPercent: number): number {
  return weightKg * (bodyFatPercent / 100);
}

function resolveKcalPerKgLoss(
  weightKg: number,
  deltaWeightKg: number,
  bodyFatPercent?: number,
  gender?: Gender,
  clampCalories: boolean = true
): number {
  if (isValidBodyFat(bodyFatPercent)) {
    return getEffectiveKcalPerKgWeightLoss(
      fatMassKg(weightKg, bodyFatPercent),
      deltaWeightKg,
      gender,
      clampCalories
    );
  }

  return DEFAULT_KCAL_PER_KG_LOSS;
}

function bodyFatPercentFromFatMass(fatMassKgValue: number, weightKg: number): number {
  if (weightKg <= 0) {
    return 0;
  }

  return Math.max(0, Math.min(100, (fatMassKgValue / weightKg) * 100));
}

export function getWeightChangeComposition(
  initialFatMassKg: number,
  deltaWeightKg: number,
  liftingExperience?: LiftingExperience,
  gender?: Gender
): { fatChangeKg: number; leanChangeKg: number } {
  if (deltaWeightKg === 0) {
    return { fatChangeKg: 0, leanChangeKg: 0 };
  }

  if (deltaWeightKg > 0) {
    const fatFraction = getGainFatFraction(liftingExperience);
    return {
      fatChangeKg: parseFloat((fatFraction * deltaWeightKg).toFixed(2)),
      leanChangeKg: parseFloat(((1 - fatFraction) * deltaWeightKg).toFixed(2)),
    };
  }

  const leanFraction =
    initialFatMassKg > 0 ? forbesDeltaLeanFraction(initialFatMassKg, deltaWeightKg, gender) : null;

  if (leanFraction === null) {
    return {
      fatChangeKg: parseFloat((0.75 * deltaWeightKg).toFixed(2)),
      leanChangeKg: parseFloat((0.25 * deltaWeightKg).toFixed(2)),
    };
  }

  const leanChangeKg = parseFloat((leanFraction * deltaWeightKg).toFixed(2));
  const fatChangeKg = parseFloat((deltaWeightKg - leanChangeKg).toFixed(2));
  return { fatChangeKg, leanChangeKg };
}

export const ACTIVITY_MULTIPLIERS: Record<number, number> = {
  1: 1.2,
  2: 1.375,
  3: 1.55,
  4: 1.725,
  5: 1.9,
};

const DEFAULT_CALORIE_ADJUSTMENTS: Record<WeightGoal, number> = {
  lose: -500,
  maintain: 0,
  gain: 250,
};

/**
 * Target weekly loss rate as a fraction of body weight.
 * Falls back to a moderate 0.5%/week when body fat is unknown.
 * When body fat is available, leaner users get a smaller recommended rate
 * while higher-body-fat users can tolerate a slightly larger deficit.
 * Params:
 * - bodyFatPercent: Optional body fat percentage (0-100)
 * - gender: Optional gender ('male' or 'female')
 *
 * Returns:
 * - Recommended weekly loss rate as a fraction of body weight
 *
 * SCIENTIFIC BASIS:
 * - Rates (0.35% - 0.65%): Based on Garthe et al. (2011) to maximize lean mass retention.
 *   https://pmc.ncbi.nlm.nih.gov/articles/PMC9012799/
 * - Body Fat Thresholds: American Council on Exercise (ACE) clinical classifications.
 */
function getRecommendedWeeklyLossRate(bodyFatPercent?: number, gender?: Gender): number {
  const fallbackRate = 0.005;

  if (!isValidBodyFat(bodyFatPercent)) {
    return fallbackRate;
  }

  const leanThreshold = gender === 'female' ? 20 : 10;

  const highThreshold = gender === 'female' ? 32 : 25;

  const minRate = 0.0035;

  const maxRate = 0.0065;

  if (bodyFatPercent <= leanThreshold) {
    return minRate;
  }

  if (bodyFatPercent >= highThreshold) {
    return maxRate;
  }

  const progress = (bodyFatPercent - leanThreshold) / (highThreshold - leanThreshold);
  return minRate + progress * (maxRate - minRate);
}

/**
 * Personalized calorie adjustment (relative to TDEE) from weight goal and body weight.
 * Uses a weight-based fallback by default so body fat remains a true "nice to have".
 * When body fat is available and valid, it refines the recommended rate of loss and
 * the energy density of tissue lost.
 *
 * Params:
 * - weightGoal: User's weight goal ('lose', 'maintain', 'gain')
 * - weightKg: User's current weight in kilograms
 * - bodyFatPercent: Optional body fat percentage (0-100)
 * - gender: Optional gender ('male' or 'female')
 *
 * Returns:
 * - Calorie adjustment relative to TDEE
 *
 * SCIENTIFIC BASIS:
 * - Tissue Energy Density (Forbes Curve): Leaner individuals lose a higher ratio of muscle to fat.
 *   Forbes (1987) / Hall (2011) Dynamic Energy Balance Model: https://pmc.ncbi.nlm.nih.gov/articles/PMC3880593/
 * - Lean Bulking Surplus: ~0.25% body weight gain per week minimizes fat spillover.
 *   Iraki et al. (2019): https://jissn.biomedcentral.com/articles/10.1186/s12970-019-0297-8
 */
export function getCalorieAdjustment(
  weightGoal: WeightGoal,
  weightKg: number,
  bodyFatPercent?: number,
  gender?: Gender,
  clampCalories: boolean = true
): number {
  if (weightGoal === 'maintain') {
    return 0;
  }

  if (weightGoal === 'lose') {
    const weeklyLossKg = weightKg * getRecommendedWeeklyLossRate(bodyFatPercent, gender);
    const kcalPerKg = resolveKcalPerKgLoss(
      weightKg,
      -weeklyLossKg,
      bodyFatPercent,
      gender,
      clampCalories
    );
    const deficit = (weeklyLossKg * kcalPerKg) / 7;

    if (!clampCalories) {
      return -Math.round(deficit);
    }

    return -Math.max(250, Math.min(750, Math.round(deficit)));
  }

  const surplus = 2.75 * weightKg;

  if (!clampCalories) {
    return Math.round(surplus);
  }

  return Math.max(150, Math.min(400, Math.round(surplus)));
}

export function getExactCalorieAdjustment(
  weightGoal: 'lose' | 'gain',
  currentWeightKg: number,
  targetWeightKg: number,
  daysToGoal: number,
  bodyFatPercent?: number,
  gender?: Gender,
  liftingExperience?: LiftingExperience
): number {
  if (daysToGoal <= 0) {
    return 0;
  }

  if (weightGoal === 'lose') {
    const weeklyLossKg = ((currentWeightKg - targetWeightKg) / daysToGoal) * 7;
    if (weeklyLossKg <= 0) {
      return 0;
    }

    const totalDeltaKg = targetWeightKg - currentWeightKg;
    const kcalPerKg = resolveKcalPerKgLoss(
      currentWeightKg,
      totalDeltaKg,
      bodyFatPercent,
      gender,
      false
    );
    return -Math.round((weeklyLossKg * kcalPerKg) / 7);
  }

  const weeklyGainKg = ((targetWeightKg - currentWeightKg) / daysToGoal) * 7;
  if (weeklyGainKg <= 0) {
    return 0;
  }

  const kcalPerKg = getEffectiveKcalPerKgGain(liftingExperience);
  return Math.round((weeklyGainKg * kcalPerKg) / 7);
}

const WEIGHT_GOAL_LABELS: Record<WeightGoal, string> = {
  lose: 'moderateWeightLoss',
  maintain: 'generalFitness',
  gain: 'leanBulk',
};

/**
 * Macro percentage splits per fitness goal: [carbsPct, proteinPct, fatsPct].
 *
 * These splits are derived from the following evidence-based sources:
 *
 * 1. **Institute of Medicine (IOM) Acceptable Macronutrient Distribution Ranges (AMDR)**:
 *    - Carbohydrates: 45–65% of total energy (DRI 2005)
 *    - Protein: 10–35% of total energy
 *    - Fat: 20–35% of total energy
 *    Source: Institute of Medicine. Dietary Reference Intakes for Energy, Carbohydrate, Fiber, Fat, Fatty Acids, Cholesterol, Protein, and Amino Acids. National Academies Press, 2005.
 *    https://doi.org/10.17226/10490
 *
 * 2. **International Society of Sports Nutrition (ISSN) Position Stand**: Protein and Exercise (2017)
 *    - Protein needs: 1.4–2.0 g/kg/day for most exercisers; higher during energy restriction
 *    - Higher protein intakes (≥2.3 g/kg FFM) maximize muscle retention during cuts
 *    Source: Jäger et al., J Int Soc Sports Nutr. 2017;14:20.
 *    https://pubmed.ncbi.nlm.nih.gov/28642676/
 *
 * 3. **ACSM/ADA/DC Joint Position Stand**: Nutrition and Athletic Performance (2016)
 *    - Endurance athletes: 6–10 g/kg/day carbohydrate for training
 *    - Resistance athletes: lower carbohydrate, moderate protein emphasis
 *    Source: Thomas et al., Med Sci Sports Exerc. 2016;48(3):543-568.
 *    https://pubmed.ncbi.nlm.nih.gov/26891166/
 *
 * 4. **Helms et al. (2014)**: Evidence-based recommendations for bodybuilders
 *    - During caloric restriction: 2.3–3.1 g/kg FFM protein recommended
 *    - Fat intake: 15–30% of calories to maintain hormonal function
 *    Source: Helms et al., J Sports Sci. 2014;32(18):1701-1711.
 *    https://pubmed.ncbi.nlm.nih.gov/25000063/
 *
 * Goal-specific reasoning:
 * - **weight_loss (40C/30P/30F)**: Higher protein (30%) aligns with ISSN/Helms
 *   recommendations for muscle preservation during caloric deficit. Moderate fat
 *   (30%) maintains hormonal function. Carbs adjusted to support deficit.
 * - **endurance (55C/20P/25F)**: Higher carbs (55%) approach the lower bound of
 *   ACSM recommendations (6–10 g/kg) for glycogen-demanding training. Lower
 *   protein sufficient for non-hypertrophy goals.
 * - **hypertrophy (45C/30P/25F)**: Balanced approach with protein at 30% to support
 *   muscle protein synthesis (1.6–2.2 g/kg for average body weights). Moderate
 *   carbs support training volume without excessive fat.
 * - **strength (50C/30P/20F)**: Emphasizes carbs (50%) for glycolytic demands of
 *   heavy compound lifting. Protein at 30% supports recovery. Fat at minimum IOM
 *   threshold (20%) to allow higher carb/protein priority.
 * - **general (45C/25P/30F)**: Centered within IOM AMDR. Protein at 25% provides
 *   ~1.2–1.6 g/kg for average adults, appropriate for general fitness.
 *
 * Important caveat: Percentage-based targets are less precise than absolute g/kg
 * recommendations. These splits assume typical body compositions; athletes with
 * outlier body weights may need gram-based adjustments (see ISSN position stand).
 */
const MACRO_SPLITS: Record<FitnessGoal, { carbsPct: number; proteinPct: number; fatsPct: number }> =
  nutritionRules.macroSplits;

export const BODY_FAT_UNCERTAINTY = 4;

export const BODY_FAT_MIN = nutritionRules.bodyLimits.bodyFatPercent.min;
export const BODY_FAT_MAX = nutritionRules.bodyLimits.bodyFatPercent.max;

const GLYCOGEN_G_PER_KG_BW = 15;
const GLYCOGEN_HYDRATION = 3.0;
const GLYCOGEN_DRY_KCAL_PER_KG = 4206;

function getScaledTissueCoefficients(bmi?: number, age?: number): { lean: number; fat: number } {
  let lean = RMR_LEAN_KCAL_PER_KG;
  let fat = RMR_FAT_KCAL_PER_KG;

  if (bmi !== undefined && bmi > 30) {
    lean *= 0.98;
    fat *= 0.98;
  }

  if (age !== undefined && age > 50) {
    lean *= 0.97;
    fat *= 0.97;
  }

  return { lean, fat };
}

export function calculateBMRKatchMcArdle(weightKg: number, bodyFatPercent: number): number {
  const leanBodyMass = weightKg * (1 - bodyFatPercent / 100);
  return Math.round(370 + 21.6 * leanBodyMass);
}

export function isValidBodyFat(bodyFatPercent: number | undefined): bodyFatPercent is number {
  return (
    bodyFatPercent !== undefined &&
    bodyFatPercent !== null &&
    bodyFatPercent >= BODY_FAT_MIN &&
    bodyFatPercent <= BODY_FAT_MAX
  );
}

export function calculateBMR(
  gender: Gender,
  weightKg: number,
  heightCm: number,
  age: number
): number {
  const base = 10 * weightKg + 6.25 * heightCm - 5 * age;

  if (gender === 'male') {
    return Math.round(base + 5);
  }

  if (gender === 'female') {
    return Math.round(base - 161);
  }

  return Math.round(base - 78);
}

export interface TDEEParams {
  totalCalories?: number;
  totalDays?: number;
  weightChangeDays?: number;
  initialWeight?: number;
  finalWeight?: number;
  initialFatPercentage?: number;
  finalFatPercentage?: number;
  bmr?: number;
  activityLevel?: number;
  liftingExperience?: LiftingExperience;
  gender?: Gender;
  heightCm?: number;
  age?: number;
}

export const calculateTDEE = (params: TDEEParams): number => {
  const {
    totalCalories,
    totalDays,
    weightChangeDays = totalDays,
    initialWeight,
    finalWeight,
    initialFatPercentage,
    finalFatPercentage,
    bmr,
    activityLevel,
    liftingExperience,
    gender,
    heightCm,
    age,
  } = params;

  if (
    totalDays !== undefined &&
    totalDays > 0 &&
    weightChangeDays !== undefined &&
    weightChangeDays > 0 &&
    totalCalories !== undefined &&
    initialWeight !== undefined &&
    finalWeight !== undefined
  ) {
    const weightDifference = finalWeight - initialWeight;

    let fatDifference: number;
    let leanDifference: number;

    if (initialFatPercentage !== undefined && finalFatPercentage !== undefined) {
      const initialFatMass = (initialFatPercentage * initialWeight) / 100;
      const finalFatMass = (finalFatPercentage * finalWeight) / 100;

      fatDifference = finalFatMass - initialFatMass;
      leanDifference = weightDifference - fatDifference;
    } else {
      const assumedInitialFatMass =
        initialWeight * (initialFatPercentage !== undefined ? initialFatPercentage / 100 : 0.25);

      const comp = getWeightChangeComposition(
        assumedInitialFatMass,
        weightDifference,
        liftingExperience,
        gender
      );

      fatDifference = comp.fatChangeKg;
      leanDifference = comp.leanChangeKg;
    }

    const leanCalories =
      leanDifference > 0
        ? leanDifference * CALORIES_BUILD_KG_MUSCLE
        : leanDifference * CALORIES_STORED_KG_MUSCLE;

    const fatCalories =
      fatDifference > 0
        ? fatDifference * CALORIES_BUILD_KG_FAT
        : fatDifference * CALORIES_STORED_KG_FAT;

    const averageTdee = totalCalories / totalDays - (fatCalories + leanCalories) / weightChangeDays;

    const multiplier =
      activityLevel !== undefined ? (ACTIVITY_MULTIPLIERS[activityLevel] ?? 1.55) : 1.55;

    const bmi =
      initialWeight !== undefined && heightCm !== undefined && heightCm > 0
        ? bmiFromWeightAndHeightM(initialWeight, heightCm / 100)
        : undefined;
    const tissueCoeffs = getScaledTissueCoefficients(bmi, age);

    const restingDrop =
      (leanDifference / 2) * tissueCoeffs.lean + (fatDifference / 2) * tissueCoeffs.fat;

    const activityScaledDrop = restingDrop * multiplier;

    const adaptivePenalty = (weightDifference / 2) * ADAPTIVE_THERMOGENESIS_KCAL_PER_KG;

    const totalDriftAdjustment = activityScaledDrop + adaptivePenalty;

    return Math.round(averageTdee + totalDriftAdjustment);
  }

  if (bmr && activityLevel) {
    const multiplier = ACTIVITY_MULTIPLIERS[activityLevel] ?? 1.55;
    return Math.round(bmr * multiplier);
  }

  return 0;
};

export interface TargetCaloriesOptions {
  gender?: Gender;
  bmr?: number;
  weightKg?: number;
  bodyFatPercent?: number;
  disableMinimumCalories?: boolean;
  targetWeightKg?: number;
  daysToGoal?: number;
  liftingExperience?: LiftingExperience;
}

export function getEffectiveKcalPerKgGoalChange(
  weightGoal: WeightGoal,
  currentWeightKg: number,
  targetWeightKg: number,
  bodyFatPercent?: number,
  gender?: Gender,
  liftingExperience?: LiftingExperience
): number | null {
  if (weightGoal === 'maintain' || currentWeightKg <= 0 || targetWeightKg <= 0) {
    return null;
  }

  const deltaWeightKg = targetWeightKg - currentWeightKg;
  if (deltaWeightKg === 0) {
    return null;
  }

  if (weightGoal === 'lose') {
    if (deltaWeightKg >= 0) {
      return null;
    }

    return resolveKcalPerKgLoss(currentWeightKg, deltaWeightKg, bodyFatPercent, gender, false);
  }

  if (weightGoal === 'gain') {
    if (deltaWeightKg <= 0) {
      return null;
    }

    return getEffectiveKcalPerKgGain(liftingExperience);
  }

  return null;
}

function getMinimumCalorieFloor(options?: TargetCaloriesOptions): number {
  if (options?.disableMinimumCalories) {
    return 0;
  }

  if (options?.gender !== undefined) {
    return getMinCalories(options.gender, options.bmr);
  }

  return MIN_CALORIES_FEMALE;
}

export function calculateTargetCalories(
  tdee: number,
  weightGoal: WeightGoal,
  options?: TargetCaloriesOptions
): number {
  const clampCalories = !options?.disableMinimumCalories;
  const { weightKg, targetWeightKg, daysToGoal, bodyFatPercent, gender, liftingExperience } =
    options ?? {};

  if (
    weightGoal !== 'maintain' &&
    weightKg !== undefined &&
    weightKg > 0 &&
    targetWeightKg !== undefined &&
    daysToGoal !== undefined &&
    daysToGoal > 0
  ) {
    return Math.round(
      tdee +
        getExactCalorieAdjustment(
          weightGoal,
          weightKg,
          targetWeightKg,
          daysToGoal,
          bodyFatPercent,
          gender,
          liftingExperience
        )
    );
  }

  const adjustment =
    weightKg !== undefined && weightKg > 0
      ? getCalorieAdjustment(weightGoal, weightKg, bodyFatPercent, gender, clampCalories)
      : (DEFAULT_CALORIE_ADJUSTMENTS[weightGoal] ?? 0);

  const floor = getMinimumCalorieFloor(options);

  return Math.max(floor, Math.round(tdee + adjustment));
}

export interface MacroSplit {
  protein: number;
  carbs: number;
  fats: number;
  proteinPct: number;
  carbsPct: number;
  fatsPct: number;
  proteinLimited?: boolean;
}

export interface MacroOptions {
  weightKg?: number;
  bodyFatPercent?: number;
  heightCm?: number;
  goalWeightKg?: number;
  weightGoal?: WeightGoal;
}

const PROTEIN_G_PER_KG_FFM: Partial<Record<FitnessGoal, number>> =
  nutritionRules.protein.gramsPerKgFatFreeMass;

export const PROTEIN_G_PER_KG_BODYWEIGHT: Record<FitnessGoal, number> =
  nutritionRules.protein.gramsPerKgBodyweight;
export const PROTEIN_G_PER_KG_BODYWEIGHT_IN_DEFICIT =
  nutritionRules.protein.gramsPerKgBodyweightInDeficit;
const PROTEIN_REFERENCE_BMI = nutritionRules.protein.referenceBmi;
export const MAX_PROTEIN_CALORIE_SHARE = nutritionRules.protein.maxCalorieShare;
/**
 * Fat is reserved before the rest is shared out, so a protein-heavy budget cannot squeeze it to a
 * sliver. Contest-preparation guidance puts fat at 15–30% of calories for lean, hard-training
 * populations (Helms et al., 2014, https://pubmed.ncbi.nlm.nih.gov/24864135/); the low end is the floor.
 */
export const MIN_FAT_CALORIE_SHARE = nutritionRules.protein.minFatCalorieShare;

export function proteinReferenceWeightKg(
  weightKg: number,
  { heightCm, goalWeightKg }: Pick<MacroOptions, 'heightCm' | 'goalWeightKg'> = {}
): number {
  if (goalWeightKg != null && Number.isFinite(goalWeightKg) && goalWeightKg > 0) {
    return goalWeightKg;
  }

  if (heightCm != null && Number.isFinite(heightCm) && heightCm > 0) {
    const referenceKg = PROTEIN_REFERENCE_BMI * (heightCm / 100) ** 2;
    return Math.min(weightKg, referenceKg);
  }

  return weightKg;
}

export interface BodyweightProtein {
  grams: number;
  gramsPerKg: number;
  referenceWeightKg: number;
}

export function bodyweightProtein(
  fitnessGoal: FitnessGoal,
  weightKg: number,
  options: Pick<MacroOptions, 'heightCm' | 'goalWeightKg' | 'weightGoal'> = {}
): BodyweightProtein {
  const gramsPerKg = Math.max(
    PROTEIN_G_PER_KG_BODYWEIGHT[fitnessGoal] ?? PROTEIN_G_PER_KG_BODYWEIGHT.general,
    options.weightGoal === 'lose' ? PROTEIN_G_PER_KG_BODYWEIGHT_IN_DEFICIT : 0
  );
  const referenceWeightKg = proteinReferenceWeightKg(weightKg, options);
  return { grams: Math.round(referenceWeightKg * gramsPerKg), gramsPerKg, referenceWeightKg };
}

export function calculateMacros(
  targetCalories: number,
  fitnessGoal: FitnessGoal,
  options?: MacroOptions
): MacroSplit {
  const { carbsPct, proteinPct, fatsPct } = MACRO_SPLITS[fitnessGoal] ?? MACRO_SPLITS.general;

  const ffmProteinTarget = PROTEIN_G_PER_KG_FFM[fitnessGoal];
  if (
    ffmProteinTarget !== undefined &&
    options?.weightKg !== undefined &&
    options.weightKg > 0 &&
    isValidBodyFat(options.bodyFatPercent)
  ) {
    const ffmKg = options.weightKg * (1 - options.bodyFatPercent! / 100);
    return splitAroundProtein(
      targetCalories,
      Math.round(ffmKg * ffmProteinTarget),
      carbsPct,
      fatsPct
    );
  }

  if (options?.weightKg !== undefined && options.weightKg > 0) {
    const { grams } = bodyweightProtein(fitnessGoal, options.weightKg, options);
    return splitAroundProtein(targetCalories, grams, carbsPct, fatsPct);
  }

  return {
    protein: Math.round((targetCalories * proteinPct) / 100 / CALORIES_FOR_PROTEIN),
    carbs: Math.round((targetCalories * carbsPct) / 100 / CALORIES_FOR_CARBS),
    fats: Math.round((targetCalories * fatsPct) / 100 / CALORIES_FOR_FAT),
    proteinPct,
    carbsPct,
    fatsPct,
  };
}

function splitAroundProtein(
  targetCalories: number,
  protein: number,
  carbsShare: number,
  fatsShare: number
): MacroSplit {
  const proteinLimit = Math.floor(
    (targetCalories * MAX_PROTEIN_CALORIE_SHARE) / CALORIES_FOR_PROTEIN
  );
  const proteinLimited = protein > proteinLimit;
  if (proteinLimited) {
    protein = Math.max(0, proteinLimit);
  }

  const remaining = Math.max(0, targetCalories - protein * CALORIES_FOR_PROTEIN);
  const carbsFatSum = carbsShare + fatsShare;
  const fatKcal = Math.min(
    remaining,
    Math.max((remaining * fatsShare) / carbsFatSum, targetCalories * MIN_FAT_CALORIE_SHARE)
  );
  const carbs = Math.round((remaining - fatKcal) / CALORIES_FOR_CARBS);
  const fats = Math.round(fatKcal / CALORIES_FOR_FAT);
  const proteinPct = Math.round((protein * CALORIES_FOR_PROTEIN * 100) / targetCalories);
  const carbsPct = Math.round((carbs * CALORIES_FOR_CARBS * 100) / targetCalories);
  return {
    protein,
    carbs,
    fats,
    proteinPct,
    carbsPct,
    fatsPct: Math.max(0, 100 - proteinPct - carbsPct),
    ...(proteinLimited ? { proteinLimited } : {}),
  };
}

export interface WeightProjection {
  weeklyWeightChangeKg: number;
  projectedWeightKg: number;
  projectionDays: number;
}

export interface WeightProjectionOptions {
  bodyFatPercent?: number;
  weightGoal?: WeightGoal;
  liftingExperience?: LiftingExperience;
  gender?: Gender;
  disableMinimumCalories?: boolean;
}

export function calculateWeightProjection(
  currentWeightKg: number,
  targetCalories: number,
  tdee: number,
  options?: WeightProjectionOptions
): WeightProjection {
  const dailyDelta = targetCalories - tdee;
  const clampCalories = !options?.disableMinimumCalories;

  if (dailyDelta === 0) {
    return {
      weeklyWeightChangeKg: 0,
      projectedWeightKg: parseFloat(currentWeightKg.toFixed(1)),
      projectionDays: PROJECTION_DAYS,
    };
  }

  let kcalPerKg: number;
  if (dailyDelta < 0) {
    const roughDeltaKg = (dailyDelta * PROJECTION_DAYS) / DEFAULT_KCAL_PER_KG_LOSS;
    kcalPerKg = resolveKcalPerKgLoss(
      currentWeightKg,
      roughDeltaKg,
      options?.bodyFatPercent,
      options?.gender,
      clampCalories
    );
  } else {
    kcalPerKg = getEffectiveKcalPerKgGain(options?.liftingExperience);
  }

  const weeklyWeightChangeKg = (dailyDelta * 7) / kcalPerKg;

  let projectedWeightKg: number;
  if (dailyDelta < 0) {
    const glycogenDryKg = currentWeightKg * (GLYCOGEN_G_PER_KG_BW / 1000);
    const glycogenWetKg = glycogenDryKg * (1 + GLYCOGEN_HYDRATION);
    const glycogenEnergyKcal = glycogenDryKg * GLYCOGEN_DRY_KCAL_PER_KG;

    const totalDeficitKcal = Math.abs(dailyDelta * PROJECTION_DAYS);
    const earlyPhaseKcal = Math.min(totalDeficitKcal, glycogenEnergyKcal);
    const earlyPhaseWeightLoss = (earlyPhaseKcal * glycogenWetKg) / glycogenEnergyKcal;
    const steadyPhaseWeightLoss = (totalDeficitKcal - earlyPhaseKcal) / kcalPerKg;
    projectedWeightKg = currentWeightKg - earlyPhaseWeightLoss - steadyPhaseWeightLoss;
  } else {
    projectedWeightKg = currentWeightKg + (dailyDelta * PROJECTION_DAYS) / kcalPerKg;
  }

  return {
    weeklyWeightChangeKg: parseFloat(weeklyWeightChangeKg.toFixed(2)),
    projectedWeightKg: parseFloat(projectedWeightKg.toFixed(1)),
    projectionDays: PROJECTION_DAYS,
  };
}

export function computeWeightChangeFromCalorieDelta(
  totalDeltaKcal: number,
  currentWeightKg: number,
  options?: WeightProjectionOptions
): number {
  if (totalDeltaKcal === 0) {
    return 0;
  }

  const clampCalories = !options?.disableMinimumCalories;
  let kcalPerKg: number;
  if (totalDeltaKcal > 0) {
    kcalPerKg = getEffectiveKcalPerKgGain(options?.liftingExperience);
  } else {
    const roughDeltaKg = totalDeltaKcal / DEFAULT_KCAL_PER_KG_LOSS;
    kcalPerKg = resolveKcalPerKgLoss(
      currentWeightKg,
      roughDeltaKg,
      options?.bodyFatPercent,
      options?.gender,
      clampCalories
    );
  }

  return totalDeltaKcal / kcalPerKg;
}

export function lbsToKg(lbs: number): number {
  return convert(lbs, 'lb').to('kg') as number;
}

export function inchesToCm(inches: number): number {
  return convert(inches, 'in').to('cm') as number;
}

export function normalizeWeightGoal(raw: string | undefined): WeightGoal {
  if (!raw) {
    return 'maintain';
  }

  const lower = raw.toLowerCase();
  if (lower === 'lose') {
    return 'lose';
  }

  if (lower === 'gain') {
    return 'gain';
  }

  if (lower === 'maintain') {
    return 'maintain';
  }

  return 'maintain';
}

export function normalizeFitnessGoal(raw: string): FitnessGoal {
  const lower = raw.toLowerCase();

  if (lower.includes('hypertrophy') || lower.includes('build muscle')) {
    return 'hypertrophy';
  }

  if (lower.includes('strength') || lower.includes('lift heavier')) {
    return 'strength';
  }

  if (lower.includes('endurance') || lower.includes('stamina')) {
    return 'endurance';
  }

  if (lower.includes('weight loss') || lower.includes('burn fat')) {
    return 'weight_loss';
  }

  if (lower.includes('general') || lower.includes('fitness')) {
    return 'general';
  }

  const validKeys: FitnessGoal[] = [
    'hypertrophy',
    'strength',
    'endurance',
    'weight_loss',
    'general',
  ];
  if (validKeys.includes(raw as FitnessGoal)) {
    return raw as FitnessGoal;
  }

  return 'general';
}

export function fiberFromCalories(targetCalories: number): number {
  const fiber = (targetCalories / 1000) * 14;
  return Math.round(Math.max(25, Math.min(40, fiber)));
}

export function bmiFromWeightAndHeightM(weightKg: number, heightM: number): number {
  if (heightM <= 0) {
    return 0;
  }

  return parseFloat((weightKg / (heightM * heightM)).toFixed(1));
}

export function ffmiFromWeightHeightAndBodyFat(
  weightKg: number,
  heightM: number,
  bodyFatPercent: number
): number {
  if (heightM <= 0) {
    return 0;
  }

  const ffm = weightKg * (1 - bodyFatPercent / 100);
  return parseFloat((ffm / (heightM * heightM)).toFixed(1));
}

export function estimateTargetBodyFatWhenCutting(
  currentWeightKg: number,
  projectedWeightKg: number,
  currentBodyFatPercent: number
): number {
  const weightLost = currentWeightKg - projectedWeightKg;
  if (weightLost <= 0) {
    return currentBodyFatPercent;
  }

  const fatLostKg = 0.7 * weightLost;
  const currentFatKg = currentWeightKg * (currentBodyFatPercent / 100);
  const targetFatKg = Math.max(0, currentFatKg - fatLostKg);
  const targetBodyFat = (targetFatKg / projectedWeightKg) * 100;
  return parseFloat(Math.max(0, Math.min(100, targetBodyFat)).toFixed(1));
}

export function planToInitialGoals(plan: NutritionPlan): Partial<NutritionGoals> {
  const fiber = fiberFromCalories(plan.targetCalories);
  let eatingPhase: EatingPhase = 'maintain';
  if (plan.targetCalories < plan.tdee) {
    eatingPhase = 'cut';
  } else if (plan.targetCalories > plan.tdee) {
    eatingPhase = 'bulk';
  }

  return {
    totalCalories: plan.targetCalories,
    protein: plan.protein,
    carbs: plan.carbs,
    fats: plan.fats,
    fiber,
    eatingPhase,
    targetWeight: plan.projectedWeightKg,
    targetBodyFat: plan.targetBodyFat,
    targetBMI: plan.targetBMI,
    targetFFMI: plan.targetFFMI,
    targetDate: null,
  };
}

export interface WeeklyCheckinData {
  checkinDate: number;
  targetWeight: number;
  targetBodyFat?: number;
  targetBmi?: number;
  targetFfmi?: number;
}

export function generateWeeklyCheckins(
  plan: NutritionPlan,
  startDate: number,
  endDate: number,
  heightM: number,
  currentBodyFatPercent: number | null,
  frequencyDays: number = 7,
  finalTargetWeightKg?: number | null
): WeeklyCheckinData[] {
  const startDayKey = localDayStartFromUtcMs(startDate);
  const endDayKey = localDayStartFromUtcMs(endDate);
  const totalCalendarDays = Math.max(
    0,
    differenceInCalendarDays(new Date(endDayKey), new Date(startDayKey))
  );

  if (totalCalendarDays <= frequencyDays) {
    return [];
  }

  const totalIntervals = Math.floor(totalCalendarDays / frequencyDays);
  const checkins: WeeklyCheckinData[] = [];

  const currentWeightKg = plan.currentWeightKg;
  const dailyWeightChangeKg = plan.weeklyWeightChangeKg / 7;
  const hasExplicitTargetWeight =
    typeof finalTargetWeightKg === 'number' && Number.isFinite(finalTargetWeightKg);
  const totalWeightChangeKg = hasExplicitTargetWeight
    ? finalTargetWeightKg - currentWeightKg
    : dailyWeightChangeKg * totalCalendarDays;
  const isCutting = totalWeightChangeKg < 0;
  const isBulking = totalWeightChangeKg > 0;

  for (let interval = 1; interval < totalIntervals; interval++) {
    const checkinDate = localDayKeyPlusCalendarDays(startDayKey, interval * frequencyDays);
    const daysElapsed = interval * frequencyDays;
    const progress = totalCalendarDays > 0 ? daysElapsed / totalCalendarDays : 0;
    const interpolatedWeight = hasExplicitTargetWeight
      ? currentWeightKg + totalWeightChangeKg * progress
      : currentWeightKg + dailyWeightChangeKg * daysElapsed;
    const intermediateWeight = parseFloat(interpolatedWeight.toFixed(1));

    let intermediateBodyFat: number | undefined;
    if (currentBodyFatPercent !== null && currentBodyFatPercent > 0) {
      if (isCutting) {
        intermediateBodyFat = estimateTargetBodyFatWhenCutting(
          currentWeightKg,
          intermediateWeight,
          currentBodyFatPercent
        );
      } else if (isBulking) {
        const weightGained = intermediateWeight - currentWeightKg;
        if (weightGained > 0) {
          const currentFatKg = currentWeightKg * (currentBodyFatPercent / 100);
          const fatFraction = getGainFatFraction(plan.liftingExperience);
          const fatGainedKg = weightGained * fatFraction;

          const newFatKg = currentFatKg + fatGainedKg;
          intermediateBodyFat = parseFloat(
            Math.max(0, Math.min(100, (newFatKg / intermediateWeight) * 100)).toFixed(1)
          );
        } else {
          intermediateBodyFat = currentBodyFatPercent;
        }
      } else {
        intermediateBodyFat = currentBodyFatPercent;
      }
    }

    const intermediateBmi =
      heightM > 0 ? bmiFromWeightAndHeightM(intermediateWeight, heightM) : undefined;
    const intermediateFfmi =
      intermediateBodyFat != null && heightM > 0
        ? ffmiFromWeightHeightAndBodyFat(intermediateWeight, heightM, intermediateBodyFat)
        : undefined;

    checkins.push({
      checkinDate,
      targetWeight: intermediateWeight,
      targetBodyFat: intermediateBodyFat,
      targetBmi: intermediateBmi,
      targetFfmi: intermediateFfmi,
    });
  }

  return checkins;
}

export function calculateNutritionPlan(input: NutritionCalculatorInput): NutritionPlan {
  const {
    gender,
    weightKg,
    heightCm,
    age,
    activityLevel,
    weightGoal: requestedWeightGoal,
    fitnessGoal,
    bodyFatPercent,
    historicalTotalCalories,
    historicalTotalDays,
    historicalWeightChangeDays,
    historicalInitialWeightKg,
    historicalFinalWeightKg,
    historicalInitialFatPercent,
    historicalFinalFatPercent,
    disableMinimumCalories,
  } = input;

  const weightGoal =
    requestedWeightGoal === 'lose' &&
    heightCm > 0 &&
    bmiFromWeightAndHeightM(weightKg, heightCm / 100) < nutritionRules.underweightBmi
      ? 'maintain'
      : requestedWeightGoal;

  const useBodyFat = isValidBodyFat(bodyFatPercent);

  const bmr = useBodyFat
    ? calculateBMRKatchMcArdle(weightKg, bodyFatPercent)
    : calculateBMR(gender, weightKg, heightCm, age);

  const sharedTdeeParams: TDEEParams = {
    bmr,
    activityLevel,
    liftingExperience: input.liftingExperience,
    totalCalories: historicalTotalCalories,
    totalDays: historicalTotalDays,
    weightChangeDays: historicalWeightChangeDays,
    initialWeight: historicalInitialWeightKg,
    finalWeight: historicalFinalWeightKg,
    initialFatPercentage: historicalInitialFatPercent,
    finalFatPercentage: historicalFinalFatPercent,
    gender,
    heightCm,
    age,
  };

  const tdee = calculateTDEE(sharedTdeeParams);

  const baseTargetCaloriesOpts: TargetCaloriesOptions = {
    gender,
    weightKg,
    bodyFatPercent,
    disableMinimumCalories,
  };
  const calculateTargetCaloriesForBmr = (tdeeValue: number, bmrValue: number): number =>
    calculateTargetCalories(tdeeValue, weightGoal, { ...baseTargetCaloriesOpts, bmr: bmrValue });
  const targetCalories = calculateTargetCaloriesForBmr(tdee, bmr);

  const macros = calculateMacros(targetCalories, fitnessGoal, {
    weightKg,
    bodyFatPercent,
    heightCm,
    weightGoal,
  });

  const projection = calculateWeightProjection(weightKg, targetCalories, tdee, {
    bodyFatPercent,
    weightGoal,
    liftingExperience: input.liftingExperience,
    gender,
    disableMinimumCalories,
  });

  const goalLabel = WEIGHT_GOAL_LABELS[weightGoal] ?? 'generalFitness';

  let minTargetCalories: number | undefined;
  let maxTargetCalories: number | undefined;

  if (useBodyFat) {
    const highBF = Math.min(bodyFatPercent + BODY_FAT_UNCERTAINTY, 99);
    const bmrLow = calculateBMRKatchMcArdle(weightKg, highBF);
    const tdeeLow = calculateTDEE({ ...sharedTdeeParams, bmr: bmrLow });
    minTargetCalories = calculateTargetCaloriesForBmr(tdeeLow, bmrLow);

    const lowBF = Math.max(bodyFatPercent - BODY_FAT_UNCERTAINTY, 1);
    const bmrHigh = calculateBMRKatchMcArdle(weightKg, lowBF);
    const tdeeHigh = calculateTDEE({ ...sharedTdeeParams, bmr: bmrHigh });
    maxTargetCalories = calculateTargetCaloriesForBmr(tdeeHigh, bmrHigh);
  }

  const dailyDelta = targetCalories - tdee;
  const dailyCalorieDeficit = dailyDelta < 0 ? Math.abs(dailyDelta) : undefined;
  const dailyCalorieSurplus = dailyDelta > 0 ? dailyDelta : undefined;

  const totalWeightChangeKg = projection.projectedWeightKg - weightKg;
  let estimatedFatChangeKg: number | undefined;
  let estimatedLeanChangeKg: number | undefined;
  if (totalWeightChangeKg !== 0) {
    const initialFatMassKg = useBodyFat ? fatMassKg(weightKg, bodyFatPercent!) : weightKg * 0.25;
    const comp = getWeightChangeComposition(
      initialFatMassKg,
      totalWeightChangeKg,
      input.liftingExperience,
      gender
    );
    estimatedFatChangeKg = comp.fatChangeKg;
    estimatedLeanChangeKg = comp.leanChangeKg;
  }

  const targetBMI =
    heightCm > 0
      ? bmiFromWeightAndHeightM(projection.projectedWeightKg, heightCm / 100)
      : undefined;

  let targetBodyFat: number | undefined;
  if (useBodyFat) {
    if (weightGoal === 'lose' && estimatedFatChangeKg !== undefined) {
      const newFatMassKg = fatMassKg(weightKg, bodyFatPercent!) + estimatedFatChangeKg;
      targetBodyFat = parseFloat(
        bodyFatPercentFromFatMass(newFatMassKg, projection.projectedWeightKg).toFixed(1)
      );
    } else if (weightGoal === 'maintain') {
      targetBodyFat = bodyFatPercent;
    } else if (weightGoal === 'gain' && estimatedFatChangeKg !== undefined) {
      const newFatMassKg = fatMassKg(weightKg, bodyFatPercent!) + estimatedFatChangeKg;
      targetBodyFat = parseFloat(
        bodyFatPercentFromFatMass(newFatMassKg, projection.projectedWeightKg).toFixed(1)
      );
    }
  }

  const targetFFMI =
    heightCm > 0 && targetBodyFat !== undefined
      ? ffmiFromWeightHeightAndBodyFat(projection.projectedWeightKg, heightCm / 100, targetBodyFat)
      : undefined;

  return {
    bmr,
    tdee,
    targetCalories,
    ...macros,
    goalLabel,
    ...projection,
    currentWeightKg: weightKg,
    liftingExperience: input.liftingExperience,
    ...(minTargetCalories !== undefined && { minTargetCalories }),
    ...(maxTargetCalories !== undefined && { maxTargetCalories }),
    ...(dailyCalorieDeficit !== undefined && { dailyCalorieDeficit }),
    ...(dailyCalorieSurplus !== undefined && { dailyCalorieSurplus }),
    ...(estimatedFatChangeKg !== undefined && { estimatedFatChangeKg }),
    ...(estimatedLeanChangeKg !== undefined && { estimatedLeanChangeKg }),
    targetBMI,
    targetBodyFat,
    targetFFMI,
  };
}

/**
 * https://pmc.ncbi.nlm.nih.gov/articles/PMC5946122/#:~:text=The%20percentage%20of%20water%20intake,aforementioned%20beverages)%20%5B5%5D.
 * https://pmc.ncbi.nlm.nih.gov/articles/PMC7692653/#:~:text=In%201945%2C%20the%20U.S.%20Food,kcal%20energy%20expended%20%5B1%5D.
 **/
export function getProposedDailyWaterIntake(tdee: number): number {
  if (!Number.isFinite(tdee) || tdee <= 0) {
    return 0;
  }

  return (tdee * 0.75) / 1000;
}
