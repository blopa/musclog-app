import mlMax from 'ml-array-max';
import mlMin from 'ml-array-min';
import { PCA } from 'ml-pca';
import savitzkyGolay from 'ml-savitzky-golay';
import otsuThreshold from 'otsu';
import { linearRegression, linearRegressionLine, quantile as ssQuantile } from 'simple-statistics';

export interface Vector3 {
  x: number;
  y: number;
  z: number;
}

export interface MotionSample {
  timestamp: number;
  accel: Vector3;
  gyro: Vector3;
  angle: Vector3;
}

export interface RepAnalysisSummary {
  repCount: number;
  sampleCount: number;
  durationMs: number;
}

const REP_ANGLE_SMOOTH_ALPHA = 0.15;
const REP_TURNING_POINT_MIN_DELTA_FRACTION = 0.15;
const REP_HEIGHT_THRESHOLD_FRACTION = 0.45;
const REP_PEAK_CLUSTER_THRESHOLD_FRACTION = 0.35;
const REP_PEAK_CLUSTER_SG_WINDOW = 11;
const REP_PEAK_CLUSTER_SG_POLYNOMIAL = 3;
const REP_CABLE_FLAT_ANGLE_RANGE_THRESHOLD_DEG = 5;
const REP_ACCEL_Z_SMOOTH_ALPHA = 0.15;
const REP_ACCEL_Z_PEAK_THRESHOLD_FRACTION = 0.3;
const REP_ACCEL_Z_LOOSE_PEAK_THRESHOLD_FRACTION = 0.2;
const REP_ACCEL_Z_MIN_PEAK_GAP_MS = 100;
const REP_ACCEL_Z_DOUBLET_GAP_MS = 500;
const REP_MEDH_REPRESENTATIVE_RATIO = 2;

const RECONCILE_MIN_PEAK_GAP_MS = 300;
const RECONCILE_MAX_SEEK_ITERATIONS = 30;

function floorMedian(values: number[]): number {
  if (values.length === 0) {
    return 0;
  }

  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

function smoothEma(values: number[], alpha: number): number[] {
  if (values.length === 0) {
    return [];
  }

  const smoothed: number[] = [values[0]];
  for (let i = 1; i < values.length; i++) {
    smoothed.push(alpha * values[i] + (1 - alpha) * smoothed[i - 1]);
  }

  return smoothed;
}

function detrendLinear(values: number[]): number[] {
  if (values.length < 2) {
    return values.slice();
  }

  const pairs = values.map((y, i) => [i, y] as [number, number]);
  const line = linearRegressionLine(linearRegression(pairs));
  return values.map((y, i) => y - line(i));
}

function trendAfterDelta(delta: number, trend: number): number {
  if (delta > 0) {
    return 1;
  }

  if (delta < 0) {
    return -1;
  }

  return trend;
}

function collectTurningPoints(
  values: number[],
  timestamps: number[],
  minDelta: number
): [number, number][] {
  if (values.length < 3) {
    return [];
  }

  const turningPoints: [number, number][] = [];
  let trend = 0;
  let lastAcceptedValue = values[0];

  for (let i = 1; i < values.length - 1; i++) {
    const delta = values[i] - values[i - 1];
    const nextTrend = trendAfterDelta(delta, trend);

    if (trend !== 0 && nextTrend !== 0 && nextTrend !== trend) {
      if (Math.abs(values[i] - lastAcceptedValue) >= minDelta) {
        turningPoints.push([timestamps[i], values[i]]);
        lastAcceptedValue = values[i];
        trend = nextTrend;
      }
    } else if (nextTrend !== 0) {
      trend = nextTrend;
    }
  }

  return turningPoints;
}

function collectPeakClusterCandidate(
  values: number[],
  timestamps: number[]
): { count: number; score: number } | null {
  if (values.length < REP_PEAK_CLUSTER_SG_WINDOW) {
    return null;
  }

  const step = Math.floor(REP_PEAK_CLUSTER_SG_WINDOW / 2);
  const smoothed = savitzkyGolay(values, 1, {
    windowSize: REP_PEAK_CLUSTER_SG_WINDOW,
    polynomial: REP_PEAK_CLUSTER_SG_POLYNOMIAL,
    derivative: 0,
  });
  const trimmedTimestamps = timestamps.slice(step, timestamps.length - step);

  const centered = detrendLinear(smoothed);
  const signalRange = mlMax(centered) - mlMin(centered);

  if (signalRange <= 0) {
    return null;
  }

  const peakThreshold = signalRange * REP_PEAK_CLUSTER_THRESHOLD_FRACTION;
  const peaks: [number, number][] = [];

  for (let i = 1; i < centered.length - 1; i++) {
    const isPeak = centered[i] > centered[i - 1] && centered[i] >= centered[i + 1];

    if (isPeak && centered[i] > peakThreshold) {
      peaks.push([trimmedTimestamps[i], centered[i]]);
    }
  }

  if (peaks.length < 3) {
    return null;
  }

  const gaps: number[] = [];
  for (let i = 1; i < peaks.length; i++) {
    gaps.push(peaks[i][0] - peaks[i - 1][0]);
  }

  const gapThreshold = ssQuantile(gaps, 0.8);

  let bestCluster = [peaks[0]];
  let currentCluster = [peaks[0]];

  for (let i = 1; i < peaks.length; i++) {
    const gap = peaks[i][0] - peaks[i - 1][0];

    if (gap <= gapThreshold) {
      currentCluster.push(peaks[i]);
    } else {
      if (currentCluster.length > bestCluster.length) {
        bestCluster = currentCluster;
      }

      currentCluster = [peaks[i]];
    }
  }

  if (currentCluster.length > bestCluster.length) {
    bestCluster = currentCluster;
  }

  if (bestCluster.length < 3) {
    return null;
  }

  const clusterGaps: number[] = [];
  for (let i = 1; i < bestCluster.length; i++) {
    clusterGaps.push(bestCluster[i][0] - bestCluster[i - 1][0]);
  }

  const meanGap = clusterGaps.reduce((sum, gap) => sum + gap, 0) / Math.max(1, clusterGaps.length);
  const gapStdDev = Math.sqrt(
    clusterGaps.reduce((sum, gap) => sum + (gap - meanGap) * (gap - meanGap), 0) /
      Math.max(1, clusterGaps.length)
  );
  const gapCv = meanGap > 0 ? gapStdDev / meanGap : 0;
  const coverage = peaks.length > 0 ? bestCluster.length / peaks.length : 0;
  const prominence = floorMedian(bestCluster.map(([, value]) => value)) / signalRange;
  const score = (coverage * prominence) / (1 + gapCv);

  return { count: bestCluster.length, score };
}

function filterCloseTurningPoints(tps: [number, number][], minGapMs: number): [number, number][] {
  if (tps.length === 0) {
    return [];
  }

  const filtered: [number, number][] = [tps[0]];

  for (let i = 1; i < tps.length; i++) {
    const [prevTs, prevVal] = filtered[filtered.length - 1];
    const [curTs, curVal] = tps[i];

    if (curTs - prevTs < minGapMs) {
      if (Math.abs(curVal) > Math.abs(prevVal)) {
        filtered[filtered.length - 1] = tps[i];
      }
    } else {
      filtered.push(tps[i]);
    }
  }

  return filtered;
}

function trimBoundaryTurningPoints(
  tps: [number, number][],
  tpMedian: number,
  medH: number,
  signalRange: number
): [number, number][] {
  if (tps.length < 4) {
    return tps;
  }

  let start = 0;
  const firstOppositeToMedian = (tps[0][1] > 0 && tpMedian < 0) || (tps[0][1] < 0 && tpMedian > 0);

  if (firstOppositeToMedian) {
    while (
      tps.length - start > 3 &&
      ((tps[start][1] > 0 && tpMedian < 0) || (tps[start][1] < 0 && tpMedian > 0))
    ) {
      start++;
    }
  }

  let end = tps.length;

  const ratio = medH > 0 ? signalRange / (2 * medH) : Infinity;
  if (ratio < REP_MEDH_REPRESENTATIVE_RATIO) {
    const halfAmps: number[] = [];
    for (let i = start; i < end - 1; i++) {
      halfAmps.push(Math.abs(tps[i + 1][1] - tps[i][1]));
    }

    if (halfAmps.length > 0) {
      const fence = otsuThreshold(halfAmps);

      if (fence > floorMedian(halfAmps)) {
        while (end - start > 3 && halfAmps[halfAmps.length - 1] >= fence) {
          end--;
          halfAmps.pop();
        }
      }
    }
  }

  return tps.slice(start, end);
}

function removeMonotoneTurningPoints(tps: [number, number][]): [number, number][] {
  let current = tps;

  for (;;) {
    const filtered: [number, number][] = [];

    for (let i = 0; i < current.length; i++) {
      if (filtered.length === 0 || i === current.length - 1) {
        filtered.push(current[i]);
        continue;
      }

      const prevVal = filtered[filtered.length - 1][1];
      const currVal = current[i][1];
      const nextVal = current[i + 1][1];
      const isBetween =
        (prevVal < currVal && currVal < nextVal) || (prevVal > currVal && currVal > nextVal);

      if (!isBetween) {
        filtered.push(current[i]);
      }
    }

    if (filtered.length === current.length) {
      return current;
    }

    current = filtered;
  }
}

function findPositivePeakTimestamps(
  values: number[],
  timestamps: number[],
  smoothAlpha: number,
  thresholdFraction: number,
  minPeakGapMs: number
): number[] {
  if (values.length < 3) {
    return [];
  }

  const smoothed = smoothEma(values, smoothAlpha);
  const baselineWindow = Math.min(20, smoothed.length);
  const baseline = floorMedian(smoothed.slice(0, baselineWindow));
  const centered = smoothed.map((value) => value - baseline);
  const signalRange = mlMax(centered) - mlMin(centered);
  const peakThreshold = signalRange * thresholdFraction;

  const peakTimestamps: number[] = [];
  let lastPeakMs: number | null = null;

  for (let i = 1; i < centered.length - 1; i++) {
    const isPeak = centered[i] > centered[i - 1] && centered[i] >= centered[i + 1];
    const gapMs = lastPeakMs === null ? Infinity : timestamps[i] - lastPeakMs;

    if (isPeak && centered[i] > peakThreshold && gapMs >= minPeakGapMs) {
      peakTimestamps.push(timestamps[i]);
      lastPeakMs = timestamps[i];
    }
  }

  return peakTimestamps;
}

function countPositivePeaks(
  values: number[],
  timestamps: number[],
  smoothAlpha: number,
  thresholdFraction: number,
  minPeakGapMs: number
): number {
  return findPositivePeakTimestamps(
    values,
    timestamps,
    smoothAlpha,
    thresholdFraction,
    minPeakGapMs
  ).length;
}

export function analyzeRecordedReps(samples: MotionSample[]): RepAnalysisSummary {
  if (samples.length === 0) {
    return { repCount: 0, sampleCount: 0, durationMs: 0 };
  }

  const timestamps = samples.map((sample) => sample.timestamp);

  const axes = ['x', 'y'] as const;
  const axisRanges: Record<'x' | 'y', number> = { x: -Infinity, y: -Infinity };
  for (const axis of axes) {
    const vals = samples.map((s) => s.angle[axis]);
    axisRanges[axis] = mlMax(vals) - mlMin(vals);
  }

  const dominantAxis = (axisRanges.x >= axisRanges.y ? 'x' : 'y') as 'x' | 'y';

  const rawValues = samples.map((s) => s.angle[dominantAxis]);
  const smoothed = smoothEma(rawValues, REP_ANGLE_SMOOTH_ALPHA);
  const baselineWindow = Math.min(20, smoothed.length);
  const baseline = floorMedian(smoothed.slice(0, baselineWindow));
  const centeredRaw = smoothed.map((value) => value - baseline);
  const signalRangeRaw = mlMax(centeredRaw) - mlMin(centeredRaw);

  const driftWindowSize = Math.min(20, Math.floor(centeredRaw.length * 0.05));
  const startMean =
    centeredRaw.slice(0, driftWindowSize).reduce((s, v) => s + v, 0) / driftWindowSize;
  const endMean = centeredRaw.slice(-driftWindowSize).reduce((s, v) => s + v, 0) / driftWindowSize;
  const driftRatio = signalRangeRaw > 0 ? Math.abs(endMean - startMean) / signalRangeRaw : 0;
  const driftActive = driftRatio >= 0.65;
  const centered = driftActive ? detrendLinear(centeredRaw) : centeredRaw;
  const signalRange = mlMax(centered) - mlMin(centered);
  const minTurningPointDelta = signalRange * REP_TURNING_POINT_MIN_DELTA_FRACTION;

  const rawTurningPoints = collectTurningPoints(centered, timestamps, minTurningPointDelta);
  const closeTrimmedTurningPoints = filterCloseTurningPoints(rawTurningPoints, 300);
  const filteredTurningPoints = driftActive
    ? removeMonotoneTurningPoints(closeTrimmedTurningPoints)
    : closeTrimmedTurningPoints;

  const allHalfAmps: number[] = [];
  for (let i = 0; i < filteredTurningPoints.length - 1; i++) {
    allHalfAmps.push(Math.abs(filteredTurningPoints[i + 1][1] - filteredTurningPoints[i][1]));
  }

  const medH = allHalfAmps.length > 0 ? floorMedian(allHalfAmps) : signalRange / 4;
  const tpMedian =
    filteredTurningPoints.length > 0 ? floorMedian(filteredTurningPoints.map(([, v]) => v)) : 0;

  const trimmedTurningPoints = trimBoundaryTurningPoints(
    filteredTurningPoints,
    tpMedian,
    medH,
    signalRange
  );
  const trimHappened = trimmedTurningPoints.length < filteredTurningPoints.length;
  const leadingTrimHappened =
    trimHappened &&
    filteredTurningPoints.length > 0 &&
    trimmedTurningPoints.length > 0 &&
    trimmedTurningPoints[0] !== filteredTurningPoints[0];

  let repHeightThreshold: number;
  if (trimHappened) {
    const trimmedHalfAmps: number[] = [];
    for (let i = 0; i < trimmedTurningPoints.length - 1; i++) {
      trimmedHalfAmps.push(Math.abs(trimmedTurningPoints[i + 1][1] - trimmedTurningPoints[i][1]));
    }

    const trimmedMedH = trimmedHalfAmps.length > 0 ? floorMedian(trimmedHalfAmps) : signalRange / 4;
    repHeightThreshold = 2 * trimmedMedH * REP_HEIGHT_THRESHOLD_FRACTION;
  } else {
    repHeightThreshold = signalRange * REP_HEIGHT_THRESHOLD_FRACTION;
  }

  let repCount = 0;
  const turningPointBuffer: number[] = [];

  for (const [, turningPoint] of trimmedTurningPoints) {
    turningPointBuffer.push(turningPoint);

    while (turningPointBuffer.length >= 3) {
      const repHeight =
        Math.abs(turningPointBuffer[0] - turningPointBuffer[1]) +
        Math.abs(turningPointBuffer[1] - turningPointBuffer[2]);

      if (repHeight > repHeightThreshold) {
        repCount++;
        turningPointBuffer.splice(0, 2);
      } else {
        turningPointBuffer.splice(0, 1);
      }
    }
  }

  const peakClusterCandidates: { count: number; score: number }[] = [];

  const pc1Scores = new PCA(samples.map((s) => [s.angle.x, s.angle.y]))
    .predict(samples.map((s) => [s.angle.x, s.angle.y]))
    .to2DArray()
    .map((r) => r[0]);
  const pc1Candidate = collectPeakClusterCandidate(pc1Scores, timestamps);
  if (pc1Candidate) {
    peakClusterCandidates.push(pc1Candidate);
  }

  for (const axis of axes) {
    const angleCandidate = collectPeakClusterCandidate(
      samples.map((sample) => sample.angle[axis]),
      timestamps
    );

    if (angleCandidate) {
      peakClusterCandidates.push(angleCandidate);
    }
  }

  for (const axis of ['x', 'y', 'z'] as const) {
    const accelCandidate = collectPeakClusterCandidate(
      samples.map((sample) => sample.accel[axis]),
      timestamps
    );

    if (accelCandidate) {
      peakClusterCandidates.push(accelCandidate);
    }
  }

  if (leadingTrimHappened) {
    const downByOneCandidates = peakClusterCandidates.filter(
      (candidate) => candidate.count === repCount - 1
    );

    if (downByOneCandidates.length > 0) {
      downByOneCandidates.sort((a, b) => b.score - a.score);
      repCount = downByOneCandidates[0].count;
    }
  }

  const angleFlatRangeDeg = Math.max(
    mlMax(samples.map((s) => s.angle.x)) - mlMin(samples.map((s) => s.angle.x)),
    mlMax(samples.map((s) => s.angle.y)) - mlMin(samples.map((s) => s.angle.y))
  );

  if (angleFlatRangeDeg <= REP_CABLE_FLAT_ANGLE_RANGE_THRESHOLD_DEG) {
    const accelZValues = samples.map((sample) => sample.accel.z);
    const strictPeakTs = findPositivePeakTimestamps(
      accelZValues,
      timestamps,
      REP_ACCEL_Z_SMOOTH_ALPHA,
      REP_ACCEL_Z_PEAK_THRESHOLD_FRACTION,
      REP_ACCEL_Z_MIN_PEAK_GAP_MS
    );
    const loosePeakTs = findPositivePeakTimestamps(
      accelZValues,
      timestamps,
      REP_ACCEL_Z_SMOOTH_ALPHA,
      REP_ACCEL_Z_LOOSE_PEAK_THRESHOLD_FRACTION,
      REP_ACCEL_Z_MIN_PEAK_GAP_MS
    );

    const hasDoublets = loosePeakTs.some(
      (t, i) => i > 0 && t - loosePeakTs[i - 1] < REP_ACCEL_Z_DOUBLET_GAP_MS
    );
    const accelZRepCount =
      !hasDoublets && loosePeakTs.length > strictPeakTs.length
        ? loosePeakTs.length
        : strictPeakTs.length;

    if (accelZRepCount > repCount) {
      repCount = accelZRepCount;
    }
  }

  return {
    repCount,
    sampleCount: samples.length,
    durationMs: Math.max(0, samples[samples.length - 1].timestamp - samples[0].timestamp),
  };
}

export interface ReconciledRepResult {
  repCount: number;
  repDurationsMs: number[];
}

export function reconcileRepCounts(
  samples: MotionSample[],
  mlRepCount: number
): ReconciledRepResult {
  const target = Math.max(0, Math.round(mlRepCount));

  if (samples.length < 10 || target === 0) {
    return { repCount: target, repDurationsMs: [] };
  }

  const n = samples.length;
  const timestamps = samples.map((s) => s.timestamp);
  const angX = samples.map((s) => s.angle.x);
  const angY = samples.map((s) => s.angle.y);

  const rawValues = mlMax(angX) - mlMin(angX) >= mlMax(angY) - mlMin(angY) ? angX : angY;

  const smoothed = smoothEma(rawValues, REP_ANGLE_SMOOTH_ALPHA);
  const baseline = floorMedian(smoothed.slice(0, Math.min(20, n)));
  const centeredRaw = smoothed.map((v) => v - baseline);
  const signalRangeRaw = mlMax(centeredRaw) - mlMin(centeredRaw);

  const driftWindow = Math.min(20, Math.floor(n * 0.05));
  const startMean = centeredRaw.slice(0, driftWindow).reduce((s, v) => s + v, 0) / driftWindow;
  const endMean = centeredRaw.slice(-driftWindow).reduce((s, v) => s + v, 0) / driftWindow;
  const driftRatio = signalRangeRaw > 0 ? Math.abs(endMean - startMean) / signalRangeRaw : 0;
  const centered = driftRatio >= 0.65 ? detrendLinear(centeredRaw) : centeredRaw;

  const signalMin = mlMin(centered);
  const signalMax = mlMax(centered);
  const signalRange = signalMax - signalMin;

  if (signalRange === 0) {
    return { repCount: target, repDurationsMs: [] };
  }

  function findPeaks(thresholdFraction: number): [number, number][] {
    const threshold = signalMin + signalRange * thresholdFraction;
    const result: [number, number][] = [];
    let lastPeakMs: number | null = null;

    for (let i = 1; i < centered.length - 1; i++) {
      const isPeak = centered[i] > centered[i - 1] && centered[i] >= centered[i + 1];
      const gapMs = lastPeakMs === null ? Infinity : timestamps[i] - lastPeakMs;

      if (isPeak && centered[i] > threshold && gapMs >= RECONCILE_MIN_PEAK_GAP_MS) {
        result.push([timestamps[i], centered[i]]);
        lastPeakMs = timestamps[i];
      }
    }

    return result;
  }

  let lo = 0.0;
  let hi = 1.0;
  let bestPeaks = findPeaks(0.0);

  for (let iter = 0; iter < RECONCILE_MAX_SEEK_ITERATIONS; iter++) {
    const mid = (lo + hi) / 2;
    const peaks = findPeaks(mid);

    if (peaks.length === target) {
      bestPeaks = peaks;
      break;
    }

    if (peaks.length > target) {
      lo = mid;
    } else {
      hi = mid;
    }

    if (Math.abs(peaks.length - target) < Math.abs(bestPeaks.length - target)) {
      bestPeaks = peaks;
    }
  }

  if (bestPeaks.length > target) {
    bestPeaks = [...bestPeaks]
      .sort((a, b) => b[1] - a[1])
      .slice(0, target)
      .sort((a, b) => a[0] - b[0]);
  }

  const peakTimestamps = bestPeaks.map(([ts]) => ts);

  if (peakTimestamps.length < 2) {
    return { repCount: target, repDurationsMs: [] };
  }

  const rawDurations = peakTimestamps.slice(1).map((ts, i) => ts - peakTimestamps[i]);

  const missingGaps = target - bestPeaks.length;

  if (missingGaps > 0) {
    const durations = [...rawDurations];

    for (let m = 0; m < missingGaps; m++) {
      let maxIdx = 0;
      for (let i = 1; i < durations.length; i++) {
        if (durations[i] > durations[maxIdx]) {
          maxIdx = i;
        }
      }

      const half = durations[maxIdx] / 2;
      durations.splice(maxIdx, 1, half, half);
    }

    return { repCount: target, repDurationsMs: durations };
  }

  return { repCount: target, repDurationsMs: rawDurations };
}
