import { MS_PER_SOLAR_DAY } from './calendarDate';
import { averagePointsByDay } from './trendWeight';

export interface MetricPoint {
  date: number;
  value: number;
}

export interface EmpiricalTDEEWindow {
  empiricalStart: number;
  empiricalEnd: number;
  initialWeight: number;
  finalWeight: number;
  initialFat?: number;
  finalFat?: number;
  empiricalDays: number;
}

export interface EmpiricalTDEEWindowOptions {
  weightsArePresmoothed?: boolean;
}

const ENDPOINT_WINDOW_DAYS = 7;
const MIN_DAYS_FOR_ENDPOINT_AVERAGES = 14;

function mean(values: number[]): number {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function anchorValue(byDay: Map<number, number>, days: number[]): number | undefined {
  const values = days
    .map((day) => byDay.get(day))
    .filter((value): value is number => value !== undefined);
  return values.length > 0 ? mean(values) : undefined;
}

export function calculateEmpiricalTDEEWindow(
  weightPoints: MetricPoint[],
  fatPoints: MetricPoint[],
  startDate: number,
  endDate: number,
  options: EmpiricalTDEEWindowOptions = {}
): EmpiricalTDEEWindow {
  const weightByDay = new Map(averagePointsByDay(weightPoints).map((p) => [p.date, p.value]));
  const fatByDay = new Map(averagePointsByDay(fatPoints).map((p) => [p.date, p.value]));

  const commonDays = Array.from(weightByDay.keys())
    .filter((day) => fatByDay.has(day))
    .sort((a, b) => a - b);

  if (commonDays.length < 2) {
    const hasWeightData = weightPoints.length >= 2;
    const empiricalStart = hasWeightData ? weightPoints[0].date : startDate;
    const empiricalEnd = hasWeightData ? weightPoints[weightPoints.length - 1].date : endDate;

    return {
      empiricalStart,
      empiricalEnd,
      initialWeight: weightPoints[0]?.value || 0,
      finalWeight: weightPoints[weightPoints.length - 1]?.value || 0,
      initialFat: fatPoints[0]?.value,
      finalFat: fatPoints[fatPoints.length - 1]?.value,
      empiricalDays: empiricalDaysBetween(empiricalStart, empiricalEnd),
    };
  }

  const longEnoughToAverage = commonDays.length > MIN_DAYS_FOR_ENDPOINT_AVERAGES;
  const averageWeights = longEnoughToAverage && !options.weightsArePresmoothed;
  const endpointDays = (average: boolean, end: 'start' | 'finish') => {
    if (!average) {
      return end === 'start' ? [commonDays[0]] : [commonDays[commonDays.length - 1]];
    }

    return end === 'start'
      ? commonDays.slice(0, ENDPOINT_WINDOW_DAYS)
      : commonDays.slice(-ENDPOINT_WINDOW_DAYS);
  };

  const startDays = endpointDays(averageWeights, 'start');
  const endDays = endpointDays(averageWeights, 'finish');
  const fatDaysStart = endpointDays(longEnoughToAverage, 'start');
  const fatDaysEnd = endpointDays(longEnoughToAverage, 'finish');

  const empiricalStart = mean(startDays);
  const empiricalEnd = mean(endDays);

  return {
    empiricalStart,
    empiricalEnd,
    initialWeight: anchorValue(weightByDay, startDays) ?? 0,
    finalWeight: anchorValue(weightByDay, endDays) ?? 0,
    initialFat: anchorValue(fatByDay, fatDaysStart),
    finalFat: anchorValue(fatByDay, fatDaysEnd),
    empiricalDays: empiricalDaysBetween(empiricalStart, empiricalEnd),
  };
}

function empiricalDaysBetween(empiricalStart: number, empiricalEnd: number): number {
  return Math.max(0, Math.ceil((empiricalEnd - empiricalStart) / MS_PER_SOLAR_DAY));
}
