import type { MuscleGroup } from '@/database/models/Exercise';
import type { ProgressiveOverloadDataPoint } from '@/database/services/WorkoutAnalytics';
import { MS_PER_SOLAR_DAY } from '@/utils/calendarDate';
import {
  MAX_E1RM_REPS,
  normalizedRelativeStrength,
  RS_ADVANCED,
  RS_ELITE,
  RS_INTERMEDIATE,
  type StrengthSubject,
} from '@/utils/relativeStrength';

const DEFAULT_BODY_WEIGHT_KG = 80;

export interface ProjectionInputs {
  dataPoints: ProgressiveOverloadDataPoint[];
  baseline1rm: number;
  targetWeight: number;
  bodyWeight?: number;
  loadMultiplier?: number;
  userGender?: 'male' | 'female' | 'other';
  muscleGroup?: MuscleGroup | null;
  hasPerformed1RMDate?: number | null;
  currentEstimated1RM?: number | null;
}

export interface ProjectionResult {
  currentEstimated1RM: number;
  weeklyProgressionRate: number;
  projectedWeeks: number | null;
  projectedDate: Date | null;
  progressPercent: number;
  deltaFromBaseline: number;
  status:
    | 'on_track'
    | 'stalling'
    | 'declining'
    | 'achieved'
    | 'ready_to_achieve'
    | 'insufficient_data'
    | 'no_history';
  achievedDate: number | null;
  dataPointCount: number;
  isRealistic: boolean;
}

export function weightedLinearRegressionSlope(
  points: { x: number; y: number }[],
  halfLifeWeeks: number = 12
): number {
  const n = points.length;
  if (n < 2) {
    return 0;
  }

  const lambda = Math.log(2) / halfLifeWeeks;
  const currentX = points[n - 1].x;

  let sumW = 0;
  let sumWX = 0;
  let sumWY = 0;
  let sumWXX = 0;
  let sumWXY = 0;

  for (const point of points) {
    const weight = Math.exp(-lambda * (currentX - point.x));

    sumW += weight;
    sumWX += weight * point.x;
    sumWY += weight * point.y;
    sumWXX += weight * point.x * point.x;
    sumWXY += weight * point.x * point.y;
  }

  const denominator = sumW * sumWXX - sumWX * sumWX;
  if (Math.abs(denominator) < 1e-10) {
    return 0;
  }

  return (sumW * sumWXY - sumWX * sumWY) / denominator;
}

function weeksBetween(startMs: number, endMs: number): number {
  const msPerWeek = 7 * MS_PER_SOLAR_DAY;
  return (endMs - startMs) / msPerWeek;
}

export function projectGoal(inputs: ProjectionInputs): ProjectionResult {
  const {
    dataPoints: rawDataPoints,
    baseline1rm,
    targetWeight,
    bodyWeight,
    loadMultiplier = 1.0,
    userGender = 'other',
    muscleGroup = null,
    hasPerformed1RMDate = null,
  } = inputs;

  const dataPoints = rawDataPoints.filter((dp) => dp.reps <= MAX_E1RM_REPS);

  if (dataPoints.length === 0) {
    const effectiveCurrent1RM = inputs.currentEstimated1RM ?? baseline1rm;
    const effectiveDelta = effectiveCurrent1RM - baseline1rm;
    const totalGap = targetWeight - baseline1rm;

    if (effectiveCurrent1RM >= targetWeight) {
      return {
        currentEstimated1RM: effectiveCurrent1RM,
        weeklyProgressionRate: 0,
        projectedWeeks: 0,
        projectedDate: new Date(),
        progressPercent: 100,
        deltaFromBaseline: effectiveDelta,
        status: hasPerformed1RMDate != null ? 'achieved' : 'ready_to_achieve',
        achievedDate: hasPerformed1RMDate ?? null,
        dataPointCount: 0,
        isRealistic: true,
      };
    }

    return {
      currentEstimated1RM: effectiveCurrent1RM,
      weeklyProgressionRate: 0,
      projectedWeeks: null,
      projectedDate: null,
      progressPercent:
        totalGap > 0 ? Math.min(100, Math.max(0, (effectiveDelta / totalGap) * 100)) : 0,
      deltaFromBaseline: effectiveDelta,
      status: 'no_history',
      achievedDate: null,
      dataPointCount: 0,
      isRealistic: true,
    };
  }

  const currentEstimated1RM =
    inputs.currentEstimated1RM ?? dataPoints[dataPoints.length - 1].estimated1RM;
  const deltaFromBaseline = currentEstimated1RM - baseline1rm;

  if (currentEstimated1RM >= targetWeight) {
    return {
      currentEstimated1RM,
      weeklyProgressionRate: 0,
      projectedWeeks: 0,
      projectedDate: new Date(),
      progressPercent: 100,
      deltaFromBaseline,
      status: hasPerformed1RMDate != null ? 'achieved' : 'ready_to_achieve',
      achievedDate: hasPerformed1RMDate ?? null,
      dataPointCount: dataPoints.length,
      isRealistic: true,
    };
  }

  const totalGap = targetWeight - baseline1rm;
  const currentGap = targetWeight - currentEstimated1RM;
  const rawProgressPercent = totalGap > 0 ? ((totalGap - currentGap) / totalGap) * 100 : 0;
  const progressPercent = Math.min(100, Math.max(0, rawProgressPercent));

  if (dataPoints.length < 3) {
    return {
      currentEstimated1RM,
      weeklyProgressionRate: 0,
      projectedWeeks: null,
      projectedDate: null,
      progressPercent,
      deltaFromBaseline,
      status: 'insufficient_data',
      achievedDate: null,
      dataPointCount: dataPoints.length,
      isRealistic: true,
    };
  }

  const firstDate = dataPoints[0].date;
  const regressionPoints = dataPoints.map((dp) => ({
    x: weeksBetween(firstDate, dp.date),
    y: dp.estimated1RM,
  }));

  const weeklyProgressionRate = weightedLinearRegressionSlope(regressionPoints);

  const subject: StrengthSubject = {
    bodyWeightKg: bodyWeight && bodyWeight > 0 ? bodyWeight : DEFAULT_BODY_WEIGHT_KG,
    loadMultiplier,
    gender: userGender,
    muscleGroup,
  };

  const relativeStrength = normalizedRelativeStrength(currentEstimated1RM, subject);

  const stallingThreshold = relativeStrength >= RS_ADVANCED ? 0.05 : 0.1;

  let status: ProjectionResult['status'];
  if (weeklyProgressionRate > stallingThreshold) {
    status = 'on_track';
  } else if (weeklyProgressionRate > -stallingThreshold) {
    status = 'stalling';
  } else {
    status = 'declining';
  }

  if (weeklyProgressionRate <= 0) {
    return {
      currentEstimated1RM,
      weeklyProgressionRate,
      projectedWeeks: null,
      projectedDate: null,
      progressPercent,
      deltaFromBaseline,
      status,
      achievedDate: null,
      dataPointCount: dataPoints.length,
      isRealistic: true,
    };
  }

  const isRealistic = isProgressionRateRealistic(currentEstimated1RM, weeklyProgressionRate, {
    ...subject,
    bodyWeightKg: bodyWeight ?? 0,
  });

  let sim1RM = currentEstimated1RM;
  let simWeeks = 0;
  const MAX_SIM_WEEKS = 104;

  const currentCapPercent = getRealisticWeeklyRateCapPercent(relativeStrength);
  const currentCapKg = (currentCapPercent / 100) * currentEstimated1RM;

  let performanceRatio = weeklyProgressionRate / Math.max(currentCapKg, 0.01);

  while (sim1RM < targetWeight && simWeeks < MAX_SIM_WEEKS) {
    simWeeks += 1;

    const simRS = normalizedRelativeStrength(sim1RM, subject);
    const simCapPercent = getRealisticWeeklyRateCapPercent(simRS);
    const simCapKg = (simCapPercent / 100) * sim1RM;

    const gain = simCapKg * performanceRatio;
    sim1RM += Math.max(gain, 0.001);

    performanceRatio *= 0.998;
  }

  const projectedWeeks = simWeeks;
  const projectedDate = new Date(Date.now() + projectedWeeks * 7 * MS_PER_SOLAR_DAY);

  return {
    currentEstimated1RM,
    weeklyProgressionRate,
    projectedWeeks,
    projectedDate,
    progressPercent,
    deltaFromBaseline,
    status,
    achievedDate: null,
    dataPointCount: dataPoints.length,
    isRealistic,
  };
}

export function getRealisticWeeklyRateCapPercent(normalizedRS: number): number {
  if (normalizedRS < RS_INTERMEDIATE) {
    return 1.5;
  }

  if (normalizedRS < RS_ELITE) {
    return 0.5;
  }

  return 0.15;
}

export function estimateConservativeTargetDate(
  current1RM: number,
  targetWeight: number,
  subject: StrengthSubject
): Date {
  if (current1RM <= 0 || targetWeight <= current1RM) {
    return new Date();
  }

  const normalizedRS = normalizedRelativeStrength(current1RM, {
    ...subject,
    bodyWeightKg: subject.bodyWeightKg > 0 ? subject.bodyWeightKg : DEFAULT_BODY_WEIGHT_KG,
  });
  const capPercent = getRealisticWeeklyRateCapPercent(normalizedRS);
  const weeklyGainKg = current1RM * (capPercent / 100);

  const gap = targetWeight - current1RM;
  const weeks = weeklyGainKg > 0.001 ? Math.ceil(gap / weeklyGainKg) : 104;
  const cappedWeeks = Math.min(Math.max(weeks, 1), 104);

  return new Date(Date.now() + cappedWeeks * 7 * MS_PER_SOLAR_DAY);
}

export function isProgressionRateRealistic(
  currentWeight: number,
  requiredRatePerWeek: number,
  subject: StrengthSubject
): boolean {
  if (currentWeight <= 0) {
    return true;
  }

  const percentPerWeek = (requiredRatePerWeek / currentWeight) * 100;

  if (subject.bodyWeightKg <= 0) {
    return percentPerWeek <= 1.0;
  }

  const relativeStrength = normalizedRelativeStrength(currentWeight, subject);
  const upperThreshold = getRealisticWeeklyRateCapPercent(relativeStrength);

  return percentPerWeek <= upperThreshold;
}
