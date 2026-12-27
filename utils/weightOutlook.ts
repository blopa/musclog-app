import type { WeightGoal } from '@/database/models/User';
import { MS_PER_SOLAR_DAY } from '@/utils/calendarDate';
import { DEFAULT_KCAL_PER_KG_LOSS } from '@/utils/nutritionCalculator';
import { nutritionRules } from '@/utils/rules/nutrition';
import { averagePointsByDay, type WeightPoint } from '@/utils/trendWeight';

const { weightNote, weightForecast, underweightBmi } = nutritionRules;

export type SuddenWeightChange = {
  changeKg: number;
  sinceDayKey: number;
  dayKeys: number[];
};

export type WeightForecast =
  | { status: 'onPace'; targetKg: number; dayKey: number }
  | { status: 'notMoving'; targetKg: number }
  | { status: 'reached'; targetKg: number };

export function findSuddenWeightChangeFromDaily(
  days: WeightPoint[],
  todayKey: number,
  goal: WeightGoal
): SuddenWeightChange | null {
  const latest = days[days.length - 1];
  const previous = days[days.length - 2];
  if (!previous || latest.date !== todayKey) {
    return null;
  }

  const gapDays = Math.round((latest.date - previous.date) / MS_PER_SOLAR_DAY);
  const changeKg = latest.value - previous.value;
  const awayFromGoal = goal === 'maintain' || (goal === 'lose' ? changeKg > 0 : changeKg < 0);
  if (
    gapDays > weightNote.maxGapDays ||
    Math.abs(changeKg) < weightNote.minChangeKg ||
    Math.abs(changeKg) > previous.value * weightNote.maxChangeShare ||
    !awayFromGoal
  ) {
    return null;
  }

  return {
    changeKg,
    sinceDayKey: previous.date,
    dayKeys: Array.from({ length: gapDays }, (_, day) => previous.date + day * MS_PER_SOLAR_DAY),
  };
}

export function findSuddenWeightChange(
  weighInsKg: WeightPoint[],
  todayKey: number,
  goal: WeightGoal
): SuddenWeightChange | null {
  return findSuddenWeightChangeFromDaily(
    averagePointsByDay(weighInsKg, { skipNonPositive: true }),
    todayKey,
    goal
  );
}

export function foodLeavesChangeUnexplained(
  change: SuddenWeightChange,
  intakeKcalByDay: (number | null)[],
  maintenanceKcal: number
): boolean {
  const logged = intakeKcalByDay.filter((kcal) => kcal !== null);
  if (maintenanceKcal <= 0 || logged.length < change.dayKeys.length) {
    return false;
  }

  const surplusKcal = logged.reduce((sum, kcal) => sum + (kcal - maintenanceKcal), 0);
  const foodKg = (Math.sign(change.changeKg) * surplusKcal) / DEFAULT_KCAL_PER_KG_LOSS;
  const marginKg = (weightNote.maintenanceMarginKcal * logged.length) / DEFAULT_KCAL_PER_KG_LOSS;

  return foodKg + marginKg <= Math.abs(change.changeKg) / 2;
}

export function isCompleteIntakeDay(kcal: number, maintenanceKcal: number): boolean {
  return kcal >= maintenanceKcal * weightNote.minLoggedDayShare;
}

function isEligibleForecastTarget(targetKg: number, heightCm: number | null): boolean {
  return targetKg > 0 && !(heightCm && targetKg / (heightCm / 100) ** 2 < underweightBmi);
}

export function forecastGoalWeightFromDaily({
  dailyWeightsKg,
  todayKey,
  targetKg,
  heightCm,
}: {
  dailyWeightsKg: WeightPoint[];
  todayKey: number;
  targetKg: number;
  heightCm: number | null;
}): WeightForecast | null {
  if (!isEligibleForecastTarget(targetKg, heightCm)) {
    return null;
  }

  const windowStart = todayKey - weightForecast.windowDays * MS_PER_SOLAR_DAY;
  const points = dailyWeightsKg
    .filter((point) => point.date >= windowStart && point.date <= todayKey)
    .map((point) => ({ day: (point.date - todayKey) / MS_PER_SOLAR_DAY, kg: point.value }));
  if (points.length < weightForecast.minWeighIns) {
    return null;
  }

  const first = points[0];
  const last = points[points.length - 1];
  if (
    last.day - first.day < weightForecast.minSpanDays ||
    -last.day > weightForecast.maxWeighInAgeDays
  ) {
    return null;
  }

  const meanDay = points.reduce((sum, point) => sum + point.day, 0) / points.length;
  const meanKg = points.reduce((sum, point) => sum + point.kg, 0) / points.length;
  const kgPerDay =
    points.reduce((sum, point) => sum + (point.day - meanDay) * (point.kg - meanKg), 0) /
    points.reduce((sum, point) => sum + (point.day - meanDay) ** 2, 0);
  const remainingKg = targetKg - (meanKg - kgPerDay * meanDay);

  if (Math.abs(remainingKg) <= weightForecast.reachedToleranceKg) {
    return { status: 'reached', targetKg };
  }

  if (
    Math.sign(kgPerDay) !== Math.sign(remainingKg) ||
    Math.abs(kgPerDay * 7) < weightForecast.minWeeklyChangeKg
  ) {
    return { status: 'notMoving', targetKg };
  }

  const daysAway = Math.ceil(remainingKg / kgPerDay);

  return daysAway > weightForecast.maxHorizonDays
    ? null
    : { status: 'onPace', targetKg, dayKey: todayKey + daysAway * MS_PER_SOLAR_DAY };
}

export function forecastGoalWeight({
  weighInsKg,
  todayKey,
  targetKg,
  heightCm,
}: {
  weighInsKg: WeightPoint[];
  todayKey: number;
  targetKg: number;
  heightCm: number | null;
}): WeightForecast | null {
  if (!isEligibleForecastTarget(targetKg, heightCm)) {
    return null;
  }

  return forecastGoalWeightFromDaily({
    dailyWeightsKg: averagePointsByDay(weighInsKg, { skipNonPositive: true }),
    todayKey,
    targetKg,
    heightCm,
  });
}
