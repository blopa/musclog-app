import { type DietQualityRules, nutritionRules } from '@/utils/rules/nutrition';

import { type SanitizedDietEntry, sanitizeDietEntry } from './sanitizeEntry';
import { CORE_MICRO_KEYS, MICRO_UNIT_META, resolveMicroTargets } from './targets';
import type {
  DietQualityBand,
  DietQualityComponentId,
  DietQualityComponentResult,
  DietQualityCoverageBadge,
  DietQualityFoodEntry,
  DietQualityLowMicroCallout,
  DietQualityMicroResult,
  DietQualityMissingFood,
  DietQualityProfile,
  DietQualityScoreSummary,
  DietQualityTrend,
  DietQualityTrendDirection,
  DietQualityWeeklyComparison,
} from './types';

const COMPONENT_ORDER: readonly DietQualityComponentId[] = [
  'fiber',
  'micros',
  'saturatedFat',
  'sodium',
  'sugar',
  'protein',
];

const TOP_OPPORTUNITY_MIN_LOSS = 0.5;
const TOP_MISSING_FOODS_LIMIT = 3;

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function lerpUp(value: number, zero: number, full: number): number {
  if (full === zero) {
    return value >= full ? 1 : 0;
  }

  return clamp01((value - zero) / (full - zero));
}

function lerpDown(value: number, full: number, zero: number): number {
  if (zero === full) {
    return value <= full ? 1 : 0;
  }

  return clamp01((zero - value) / (zero - full));
}

function resolveBand(score: number, rules: DietQualityRules): DietQualityBand {
  if (score >= rules.bands.strong) {
    return 'strong';
  }

  if (score >= rules.bands.solid) {
    return 'solid';
  }

  if (score >= rules.bands.moderate) {
    return 'moderate';
  }

  return 'diversify';
}

function resolveCoverageBadge(
  judgedPoints: number,
  rules: DietQualityRules
): DietQualityCoverageBadge {
  if (judgedPoints >= rules.highCoveragePoints) {
    return 'high';
  }

  return 'partial';
}

function scoreSimpleComponent(
  id: Exclude<DietQualityComponentId, 'micros' | 'protein'>,
  activeEntries: readonly SanitizedDietEntry[],
  totalKcal: number,
  maxPoints: number,
  minCoverageShare: number,
  getAmount: (entry: SanitizedDietEntry) => number | undefined,
  toMetric: (sumAmount: number, knownKcal: number) => number,
  toRatio: (metric: number) => number
): DietQualityComponentResult {
  let sumAmount = 0;
  let knownKcal = 0;

  for (const entry of activeEntries) {
    const amount = getAmount(entry);
    if (amount !== undefined) {
      sumAmount += amount;
      knownKcal += entry.calories;
    }
  }

  const coverageShare = totalKcal > 0 ? knownKcal / totalKcal : 0;
  const known = totalKcal > 0 && knownKcal > 0 && coverageShare >= minCoverageShare;

  if (!known) {
    return {
      id,
      maxPoints,
      coverageShare,
      known: false,
      earnedPoints: null,
      value: null,
    };
  }

  const value = toMetric(sumAmount, knownKcal);
  const earnedPoints = toRatio(value) * maxPoints;

  return {
    id,
    maxPoints,
    coverageShare,
    known: true,
    earnedPoints,
    value,
  };
}

function scoreMicrosComponent(
  activeEntries: readonly SanitizedDietEntry[],
  totalKcal: number,
  profile: DietQualityProfile,
  dayCount: number,
  rules: DietQualityRules
): {
  component: DietQualityComponentResult;
  micros: DietQualityMicroResult[];
  lowMicroCallouts: DietQualityLowMicroCallout[];
} {
  const targets = resolveMicroTargets(profile.gender, profile.ageYears, rules);
  const micros: DietQualityMicroResult[] = [];

  for (const key of CORE_MICRO_KEYS) {
    const meta = MICRO_UNIT_META[key];
    const target = targets[key];
    let knownMicroG = 0;
    let knownKcal = 0;

    for (const entry of activeEntries) {
      const amount = entry.micros[key];
      if (amount !== undefined) {
        knownMicroG += amount;
        knownKcal += entry.calories;
      }
    }

    const coverageShare = totalKcal > 0 ? knownKcal / totalKcal : 0;
    const known =
      totalKcal > 0 && knownKcal > 0 && dayCount > 0 && coverageShare >= rules.minCoverageShare;

    if (!known) {
      micros.push({
        key,
        unit: meta.unit,
        targetDisplay: target.targetDisplay,
        targetGrams: target.targetGrams,
        coverageShare,
        known: false,
        dailyIntakeDisplay: null,
        adequacyRatio: null,
        cappedRatio: null,
      });
      continue;
    }

    const scaledDailyG = (knownMicroG / dayCount) * (totalKcal / knownKcal);
    const dailyIntakeDisplay = scaledDailyG / meta.gramsPerUnit;
    const adequacyRatio = scaledDailyG / target.targetGrams;
    const cappedRatio = Math.min(rules.microCapRatio, Math.max(0, adequacyRatio));

    micros.push({
      key,
      unit: meta.unit,
      targetDisplay: target.targetDisplay,
      targetGrams: target.targetGrams,
      coverageShare,
      known: true,
      dailyIntakeDisplay,
      adequacyRatio,
      cappedRatio,
    });
  }

  const knownMicros = micros.filter((micro) => micro.known);
  const microsTrackedCount = knownMicros.length;
  const microsTotalCount = CORE_MICRO_KEYS.length;
  const componentKnown = microsTrackedCount >= rules.minMicrosTracked;
  const coverageShare = microsTrackedCount / microsTotalCount;
  const maxPoints = rules.weights.micros;

  const lowMicroCallouts: DietQualityLowMicroCallout[] = knownMicros
    .filter(
      (
        micro
      ): micro is DietQualityMicroResult & { adequacyRatio: number; dailyIntakeDisplay: number } =>
        micro.adequacyRatio !== null &&
        micro.dailyIntakeDisplay !== null &&
        micro.adequacyRatio < rules.lowNutrientAlertShare
    )
    .sort((a, b) => a.adequacyRatio - b.adequacyRatio)
    .map((micro) => ({
      key: micro.key,
      adequacyPercent: Math.round(micro.adequacyRatio * 100),
      dailyIntakeDisplay: micro.dailyIntakeDisplay,
      targetDisplay: micro.targetDisplay,
      unit: micro.unit,
    }));

  if (!componentKnown) {
    return {
      component: {
        id: 'micros',
        maxPoints,
        coverageShare,
        known: false,
        earnedPoints: null,
        value: null,
        microsTrackedCount,
        microsTotalCount,
      },
      micros,
      lowMicroCallouts,
    };
  }

  const meanCapped =
    knownMicros.reduce((sum, micro) => sum + (micro.cappedRatio ?? 0), 0) / microsTrackedCount;

  return {
    component: {
      id: 'micros',
      maxPoints,
      coverageShare,
      known: true,
      earnedPoints: meanCapped * maxPoints,
      value: meanCapped * 100,
      microsTrackedCount,
      microsTotalCount,
    },
    micros,
    lowMicroCallouts,
  };
}

function scoreProteinComponent(
  activeEntries: readonly SanitizedDietEntry[],
  totalKcal: number,
  profile: DietQualityProfile,
  dayCount: number,
  rules: DietQualityRules
): DietQualityComponentResult {
  const maxPoints = rules.weights.protein;
  const useBodyweight =
    profile.proteinReferenceWeightKg !== null &&
    Number.isFinite(profile.proteinReferenceWeightKg) &&
    profile.proteinReferenceWeightKg > 0 &&
    dayCount > 0;
  const proteinBasis = useBodyweight ? 'grams_per_kg' : 'percent_energy';
  const coverageShare = totalKcal > 0 ? 1 : 0;

  if (totalKcal <= 0) {
    return {
      id: 'protein',
      maxPoints,
      coverageShare,
      known: false,
      earnedPoints: null,
      value: null,
      proteinBasis,
    };
  }

  const totalProteinG = activeEntries.reduce((sum, entry) => sum + entry.protein, 0);

  if (useBodyweight && profile.proteinReferenceWeightKg !== null) {
    const value = totalProteinG / dayCount / profile.proteinReferenceWeightKg;
    const { zero, midpoint, midpointWeightShare, full } = rules.thresholds.proteinGramsPerKg;
    let ratio: number;

    if (value <= zero) {
      ratio = 0;
    } else if (value <= midpoint) {
      ratio = ((value - zero) / (midpoint - zero)) * midpointWeightShare;
    } else if (value < full) {
      ratio =
        midpointWeightShare + ((value - midpoint) / (full - midpoint)) * (1 - midpointWeightShare);
    } else {
      ratio = 1;
    }

    return {
      id: 'protein',
      maxPoints,
      coverageShare,
      known: true,
      earnedPoints: ratio * maxPoints,
      value,
      proteinBasis: 'grams_per_kg',
    };
  }

  const value = ((totalProteinG * 4) / totalKcal) * 100;
  const { zero, full } = rules.thresholds.proteinPctEnergyFallback;

  return {
    id: 'protein',
    maxPoints,
    coverageShare,
    known: true,
    earnedPoints: lerpUp(value, zero, full) * maxPoints,
    value,
    proteinBasis: 'percent_energy',
  };
}

function isEntryMissingComponent(
  entry: SanitizedDietEntry,
  componentId: DietQualityComponentId
): boolean {
  switch (componentId) {
    case 'fiber':
      return entry.fiber === undefined;
    case 'saturatedFat':
      return entry.micros.saturatedFat === undefined;
    case 'sodium':
      return entry.micros.sodium === undefined;
    case 'sugar':
      return entry.micros.sugar === undefined;
    case 'protein':
      return false;
    case 'micros': {
      let present = 0;
      for (const key of CORE_MICRO_KEYS) {
        if (entry.micros[key] !== undefined) {
          present += 1;
        }
      }

      return present < CORE_MICRO_KEYS.length / 2;
    }
  }
}

function computeTopOpportunity(
  components: readonly DietQualityComponentResult[]
): DietQualityComponentId | null {
  let bestId: DietQualityComponentId | null = null;
  let maxLoss = TOP_OPPORTUNITY_MIN_LOSS;

  for (const component of components) {
    if (!component.known || component.earnedPoints === null) {
      continue;
    }

    const loss = component.maxPoints - component.earnedPoints;
    if (loss > maxLoss) {
      maxLoss = loss;
      bestId = component.id;
    }
  }

  return bestId;
}

function computeTopMissingFoods(
  activeEntries: readonly SanitizedDietEntry[],
  missingComponents: readonly DietQualityComponentId[]
): DietQualityMissingFood[] {
  if (missingComponents.length === 0) {
    return [];
  }

  const groups = new Map<
    string,
    {
      foodId?: string;
      foodName: string;
      calories: number;
      missing: Set<DietQualityComponentId>;
    }
  >();

  for (const entry of activeEntries) {
    if (entry.calories <= 0) {
      continue;
    }

    const foodName = entry.foodName?.trim();
    if (!foodName) {
      continue;
    }

    const missingForEntry = missingComponents.filter((id) => isEntryMissingComponent(entry, id));
    if (missingForEntry.length === 0) {
      continue;
    }

    const groupKey = entry.foodId && entry.foodId.length > 0 ? entry.foodId : foodName;
    let group = groups.get(groupKey);
    if (!group) {
      group = {
        foodId: entry.foodId,
        foodName,
        calories: 0,
        missing: new Set<DietQualityComponentId>(),
      };
      groups.set(groupKey, group);
    }

    group.calories += entry.calories;
    for (const id of missingForEntry) {
      group.missing.add(id);
    }
  }

  return [...groups.values()]
    .sort((a, b) => b.calories - a.calories)
    .slice(0, TOP_MISSING_FOODS_LIMIT)
    .map((group) => ({
      foodId: group.foodId,
      foodName: group.foodName,
      calories: group.calories,
      missingComponents: COMPONENT_ORDER.filter((id) => group.missing.has(id)),
    }));
}

function scoreSanitizedEntries(
  sanitizedEntries: readonly SanitizedDietEntry[],
  profile: DietQualityProfile,
  dayCount: number,
  rules: DietQualityRules
): DietQualityScoreSummary {
  const activeEntries = sanitizedEntries;
  let totalKcal = 0;
  const distinctDays = new Set<number>();

  for (const entry of activeEntries) {
    if (entry.calories > 0) {
      totalKcal += entry.calories;
      distinctDays.add(entry.dayKey);
    }
  }

  const fiber = scoreSimpleComponent(
    'fiber',
    activeEntries,
    totalKcal,
    rules.weights.fiber,
    rules.minCoverageShare,
    (entry) => entry.fiber,
    (sumFiber, knownKcal) => (sumFiber / knownKcal) * 1000,
    (density) =>
      lerpUp(
        density,
        rules.thresholds.fiberGramsPer1000Kcal.zero,
        rules.thresholds.fiberGramsPer1000Kcal.full
      )
  );

  const {
    component: microsComponent,
    micros,
    lowMicroCallouts,
  } = scoreMicrosComponent(activeEntries, totalKcal, profile, dayCount, rules);

  const saturatedFat = scoreSimpleComponent(
    'saturatedFat',
    activeEntries,
    totalKcal,
    rules.weights.saturatedFat,
    rules.minCoverageShare,
    (entry) => entry.micros.saturatedFat,
    (sumSatFatG, knownKcal) => ((sumSatFatG * 9) / knownKcal) * 100,
    (pctEnergy) =>
      lerpDown(
        pctEnergy,
        rules.thresholds.saturatedFatPctEnergy.full,
        rules.thresholds.saturatedFatPctEnergy.zero
      )
  );

  const sodium = scoreSimpleComponent(
    'sodium',
    activeEntries,
    totalKcal,
    rules.weights.sodium,
    rules.minCoverageShare,
    (entry) => entry.micros.sodium,
    (sumSodiumG, knownKcal) => ((sumSodiumG * 1000) / knownKcal) * 1000,
    (densityMg) =>
      lerpDown(
        densityMg,
        rules.thresholds.sodiumMgPer1000Kcal.full,
        rules.thresholds.sodiumMgPer1000Kcal.zero
      )
  );

  const sugar = scoreSimpleComponent(
    'sugar',
    activeEntries,
    totalKcal,
    rules.weights.sugar,
    rules.minCoverageShare,
    (entry) => entry.micros.sugar,
    (sumSugarG, knownKcal) => ((sumSugarG * 4) / knownKcal) * 100,
    (pctEnergy) =>
      lerpDown(
        pctEnergy,
        rules.thresholds.sugarPctEnergy.full,
        rules.thresholds.sugarPctEnergy.zero
      )
  );

  const protein = scoreProteinComponent(activeEntries, totalKcal, profile, dayCount, rules);

  const components: DietQualityComponentResult[] = [
    fiber,
    microsComponent,
    saturatedFat,
    sodium,
    sugar,
    protein,
  ];

  let judgedPoints = 0;
  let earnedPoints = 0;
  for (const component of components) {
    if (component.known && component.earnedPoints !== null) {
      judgedPoints += component.maxPoints;
      earnedPoints += component.earnedPoints;
    }
  }

  const totalPossiblePoints = 100;
  const hasEnoughCoverage = judgedPoints >= rules.minJudgedPoints;
  const score = hasEnoughCoverage
    ? Math.min(100, Math.max(0, (earnedPoints / judgedPoints) * 100))
    : null;
  const band = score !== null ? resolveBand(score, rules) : null;
  const coverageBadge = hasEnoughCoverage ? resolveCoverageBadge(judgedPoints, rules) : null;
  const missingComponents = components
    .filter((component) => !component.known)
    .map((component) => component.id);

  return {
    status: hasEnoughCoverage ? 'scored' : 'insufficient_coverage',
    score,
    band,
    coverageBadge,
    earnedPoints,
    judgedPoints,
    totalPossiblePoints,
    eligibleDayCount: Math.max(0, dayCount),
    minEligibleDays: rules.minEligibleDays,
    loggedDayCount: distinctDays.size,
    totalEligibleCalories: totalKcal,
    components,
    micros,
    topOpportunity: computeTopOpportunity(components),
    missingComponents,
    topMissingFoods: computeTopMissingFoods(activeEntries, missingComponents),
    lowMicroCallouts,
  };
}

/**
 * Scores a pre-pooled set of food entries over `dayCount` days without applying day-eligibility
 * filtering. Keeps unknown nutrient values distinct from zero points.
 */
export function scoreEntries(
  entries: readonly DietQualityFoodEntry[],
  profile: DietQualityProfile,
  dayCount: number,
  rules: DietQualityRules = nutritionRules.dietQuality
): DietQualityScoreSummary {
  const sanitized = entries.map(sanitizeDietEntry);
  return scoreSanitizedEntries(sanitized, profile, dayCount, rules);
}

/**
 * Evaluates diet quality across a local-day window, pooling only eligible days
 * (>= `minDayCalories`, requiring >= `minEligibleDays` to produce a headline score).
 */
export function evaluateDietQualityWindow(
  entries: readonly DietQualityFoodEntry[],
  windowDayKeys: readonly number[],
  profile: DietQualityProfile,
  rules: DietQualityRules = nutritionRules.dietQuality
): DietQualityScoreSummary {
  const windowSet = new Set(windowDayKeys);
  const sanitizedWindow: SanitizedDietEntry[] = [];
  const dayCalories = new Map<number, number>();

  for (const entry of entries) {
    if (!windowSet.has(entry.dayKey)) {
      continue;
    }

    const sanitized = sanitizeDietEntry(entry);
    sanitizedWindow.push(sanitized);
    if (sanitized.calories > 0) {
      dayCalories.set(
        sanitized.dayKey,
        (dayCalories.get(sanitized.dayKey) ?? 0) + sanitized.calories
      );
    }
  }

  const loggedDayCount = dayCalories.size;
  const eligibleDayKeys = new Set<number>();
  for (const [dayKey, total] of dayCalories) {
    if (total >= rules.minDayCalories) {
      eligibleDayKeys.add(dayKey);
    }
  }

  const eligibleDayCount = eligibleDayKeys.size;
  let pooledEntries: SanitizedDietEntry[];
  let pooledDayCount: number;

  if (eligibleDayCount > 0) {
    pooledEntries = sanitizedWindow.filter((entry) => eligibleDayKeys.has(entry.dayKey));
    pooledDayCount = eligibleDayCount;
  } else if (loggedDayCount > 0) {
    pooledEntries = sanitizedWindow;
    pooledDayCount = loggedDayCount;
  } else {
    pooledEntries = [];
    pooledDayCount = 0;
  }

  const summary = scoreSanitizedEntries(pooledEntries, profile, pooledDayCount, rules);

  if (eligibleDayCount < rules.minEligibleDays) {
    return {
      ...summary,
      status: 'insufficient_days',
      score: null,
      band: null,
      coverageBadge: null,
      eligibleDayCount,
      loggedDayCount,
    };
  }

  return {
    ...summary,
    eligibleDayCount,
    loggedDayCount,
  };
}

/**
 * Evaluates current and previous windows and derives a week-over-week trend when both
 * windows achieve a valid headline score.
 */
export function evaluateDietQualityWithTrend(
  entries: readonly DietQualityFoodEntry[],
  currentWindowDayKeys: readonly number[],
  previousWindowDayKeys: readonly number[],
  profile: DietQualityProfile,
  rules: DietQualityRules = nutritionRules.dietQuality
): DietQualityWeeklyComparison {
  const current = evaluateDietQualityWindow(entries, currentWindowDayKeys, profile, rules);
  const previous = evaluateDietQualityWindow(entries, previousWindowDayKeys, profile, rules);

  let trend: DietQualityTrend | null = null;

  if (
    current.status === 'scored' &&
    previous.status === 'scored' &&
    current.score !== null &&
    previous.score !== null
  ) {
    const delta = current.score - previous.score;
    let direction: DietQualityTrendDirection;

    if (Math.abs(delta) < rules.meaningfulChangePoints) {
      direction = 'similar';
    } else if (delta > 0) {
      direction = 'up';
    } else {
      direction = 'down';
    }

    trend = {
      previousScore: previous.score,
      delta,
      direction,
    };
  }

  return {
    current,
    previous,
    trend,
  };
}
