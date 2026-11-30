import type { Units } from '@/constants/settings';
import type { Gender } from '@/database/models';
import {
  calculateBMR,
  calculateTDEE,
  getEffectiveKcalPerKgGoalChange,
  getMinCalories,
} from '@/utils/nutritionCalculator';
import { displayToCm, displayToKg } from '@/utils/unitConversion';

import { isInRange, isWholeInRange, parseToolNumber } from './toolNumbers';

export const CALORIE_ACTIVITY_LEVELS = [1, 2, 3, 4, 5] as const;

export const TDEE_RANGE_SHARE = 0.1;
export const PACE_WARNING_SHARE_PER_WEEK = 0.01;
export const DEFICIT_WARNING_SHARE_OF_TDEE = 0.25;

const MIN_AGE = 15;
const MAX_AGE = 100;
const MIN_HEIGHT_CM = 100;
const MAX_HEIGHT_CM = 250;
const MIN_WEIGHT_KG = 30;
const MAX_WEIGHT_KG = 400;
const MS_PER_DAY = 86_400_000;

export interface CalorieDeficitInput {
  units: Units;
  sex: Gender;
  ageText: string;
  heightText: string;
  weightText: string;
  activityLevel: number;
  goalWeightText: string;
  goalDate: string;
  today: string;
}

export type CalorieDeficitProblem =
  'age' | 'height' | 'weight' | 'goalWeight' | 'goalDate' | 'goalDateNotFuture';

export type CalorieDeficitWarning =
  'paceTooFast' | 'deficitTooLarge' | 'floorApplied' | 'floorAboveTdee' | 'noChange';

export interface CalorieDeficitPlan {
  direction: 'loss' | 'gain' | 'none';
  currentWeightKg: number;
  goalWeightKg: number;
  weightChangeKg: number;
  days: number;
  bmr: number;
  tdee: number;
  minCalories: number;
  kcalPerKg: number;
  requiredDailyChange: number;
  target: number;
  clamped: boolean;
  laterDays: number | null;
  laterDate: string | null;
  weeklyChangeKg: number;
  deficitShareOfTdee: number;
  rangeLow: number;
  rangeHigh: number;
  warnings: CalorieDeficitWarning[];
}

export type CalorieDeficitValidation =
  { ok: true; plan: CalorieDeficitPlan } | { ok: false; problem: CalorieDeficitProblem | null };

const ISO_DAY = /^(\d{4})-(\d{2})-(\d{2})$/;

export function parseIsoDay(value: string): number | null {
  const match = ISO_DAY.exec(value.trim());
  if (!match) {
    return null;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const ms = Date.UTC(year, month - 1, day);
  const date = new Date(ms);
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }

  return ms;
}

function directionOf(weightChangeKg: number): CalorieDeficitPlan['direction'] {
  if (weightChangeKg === 0) {
    return 'none';
  }

  return weightChangeKg < 0 ? 'loss' : 'gain';
}

export function addIsoDays(isoDay: string, days: number): string {
  const ms = parseIsoDay(isoDay);
  if (ms === null) {
    return isoDay;
  }

  return new Date(ms + days * MS_PER_DAY).toISOString().slice(0, 10);
}

export function calorieDeficitPlan(input: CalorieDeficitInput): CalorieDeficitValidation {
  if (
    input.ageText.trim() === '' ||
    input.heightText.trim() === '' ||
    input.weightText.trim() === '' ||
    input.goalWeightText.trim() === '' ||
    input.goalDate.trim() === ''
  ) {
    return { ok: false, problem: null };
  }

  const age = parseToolNumber(input.ageText);
  if (!isWholeInRange(age, MIN_AGE, MAX_AGE)) {
    return { ok: false, problem: 'age' };
  }

  const heightDisplay = parseToolNumber(input.heightText);
  const heightCm = heightDisplay === null ? null : displayToCm(heightDisplay, input.units);
  if (heightCm === null || !isInRange(heightCm, MIN_HEIGHT_CM, MAX_HEIGHT_CM)) {
    return { ok: false, problem: 'height' };
  }

  const weightDisplay = parseToolNumber(input.weightText);
  const currentWeightKg = weightDisplay === null ? null : displayToKg(weightDisplay, input.units);
  if (currentWeightKg === null || !isInRange(currentWeightKg, MIN_WEIGHT_KG, MAX_WEIGHT_KG)) {
    return { ok: false, problem: 'weight' };
  }

  const goalDisplay = parseToolNumber(input.goalWeightText);
  const goalWeightKg = goalDisplay === null ? null : displayToKg(goalDisplay, input.units);
  if (goalWeightKg === null || !isInRange(goalWeightKg, MIN_WEIGHT_KG, MAX_WEIGHT_KG)) {
    return { ok: false, problem: 'goalWeight' };
  }

  const goalMs = parseIsoDay(input.goalDate);
  const todayMs = parseIsoDay(input.today);
  if (goalMs === null || todayMs === null) {
    return { ok: false, problem: 'goalDate' };
  }

  const days = Math.round((goalMs - todayMs) / MS_PER_DAY);
  if (days < 1) {
    return { ok: false, problem: 'goalDateNotFuture' };
  }

  const bmr = calculateBMR(input.sex, currentWeightKg, heightCm, age);
  const tdee = calculateTDEE({ bmr, activityLevel: input.activityLevel });
  const minCalories = getMinCalories(input.sex, bmr);
  const weightChangeKg = goalWeightKg - currentWeightKg;
  const direction = directionOf(weightChangeKg);

  const warnings: CalorieDeficitWarning[] = [];
  if (direction === 'none') {
    warnings.push('noChange');
    return {
      ok: true,
      plan: {
        direction,
        currentWeightKg,
        goalWeightKg,
        weightChangeKg,
        days,
        bmr,
        tdee,
        minCalories,
        kcalPerKg: 0,
        requiredDailyChange: 0,
        target: tdee,
        clamped: false,
        laterDays: null,
        laterDate: null,
        weeklyChangeKg: 0,
        deficitShareOfTdee: 0,
        rangeLow: tdee - TDEE_RANGE_SHARE * tdee,
        rangeHigh: tdee + TDEE_RANGE_SHARE * tdee,
        warnings,
      },
    };
  }

  const kcalPerKg = getEffectiveKcalPerKgGoalChange(
    direction === 'loss' ? 'lose' : 'gain',
    currentWeightKg,
    goalWeightKg,
    undefined,
    input.sex
  );
  if (kcalPerKg === null) {
    return { ok: false, problem: 'goalWeight' };
  }

  const totalKcal = kcalPerKg * Math.abs(weightChangeKg);
  const requiredDailyChange = totalKcal / days;
  const deficitShareOfTdee = direction === 'loss' && tdee > 0 ? requiredDailyChange / tdee : 0;

  let target = direction === 'loss' ? tdee - requiredDailyChange : tdee + requiredDailyChange;
  let clamped = false;
  let laterDays: number | null = null;
  let laterDate: string | null = null;

  if (direction === 'loss' && target < minCalories) {
    clamped = true;
    target = minCalories;
    warnings.push('floorApplied');
    const achievableDeficit = tdee - minCalories;
    if (achievableDeficit > 0) {
      laterDays = Math.ceil(totalKcal / achievableDeficit);
      laterDate = addIsoDays(input.today, laterDays);
    } else {
      warnings.push('floorAboveTdee');
    }
  }

  const weeklyChangeKg = (weightChangeKg / days) * 7;
  if (Math.abs(weeklyChangeKg) > PACE_WARNING_SHARE_PER_WEEK * currentWeightKg) {
    warnings.push('paceTooFast');
  }

  if (deficitShareOfTdee > DEFICIT_WARNING_SHARE_OF_TDEE) {
    warnings.push('deficitTooLarge');
  }

  return {
    ok: true,
    plan: {
      direction,
      currentWeightKg,
      goalWeightKg,
      weightChangeKg,
      days,
      bmr,
      tdee,
      minCalories,
      kcalPerKg,
      requiredDailyChange,
      target,
      clamped,
      laterDays,
      laterDate,
      weeklyChangeKg,
      deficitShareOfTdee,
      rangeLow: target - TDEE_RANGE_SHARE * tdee,
      rangeHigh: target + TDEE_RANGE_SHARE * tdee,
      warnings,
    },
  };
}
