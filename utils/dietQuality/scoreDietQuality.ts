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

type NutrientComponentId = Exclude<DietQualityComponentId, 'micros' | 'protein'>;

type NutrientSpec = {
  amount: (entry: SanitizedDietEntry) => number | undefined;
  metric: (sumAmount: number, knownKcal: number) => number;
  ratio: (metric: number, thresholds: DietQualityRules['thresholds']) => number;
};

const NUTRIENT_SPECS: Record<NutrientComponentId, NutrientSpec> = {
  fiber: {
    amount: (entry) => entry.fiber,
    metric: (grams, kcal) => (grams / kcal) * 1000,
    ratio: (density, { fiberGramsPer1000Kcal: { zero, full } }) => lerpUp(density, zero, full),
  },
  saturatedFat: {
    amount: (entry) => entry.micros.saturatedFat,
    metric: (grams, kcal) => ((grams * 9) / kcal) * 100,
    ratio: (pctEnergy, { saturatedFatPctEnergy: { full, zero } }) =>
      lerpDown(pctEnergy, full, zero),
  },
  sodium: {
    amount: (entry) => entry.micros.sodium,
    metric: (grams, kcal) => ((grams * 1000) / kcal) * 1000,
    ratio: (densityMg, { sodiumMgPer1000Kcal: { full, zero } }) => lerpDown(densityMg, full, zero),
  },
  sugar: {
    amount: (entry) => entry.micros.sugar,
    metric: (grams, kcal) => ((grams * 4) / kcal) * 100,
    ratio: (pctEnergy, { sugarPctEnergy: { full, zero } }) => lerpDown(pctEnergy, full, zero),
  },
};

function scoreNutrientComponent(
  id: NutrientComponentId,
  entries: readonly SanitizedDietEntry[],
  totalKcal: number,
  rules: DietQualityRules
): DietQualityComponentResult {
  const spec = NUTRIENT_SPECS[id];
  const maxPoints = rules.weights[id];
  let sumAmount = 0;
  let knownKcal = 0;

  for (const entry of entries) {
    const amount = spec.amount(entry);
    if (amount !== undefined) {
      sumAmount += amount;
      knownKcal += entry.calories;
    }
  }

  const coverageShare = totalKcal > 0 ? knownKcal / totalKcal : 0;
  const known = totalKcal > 0 && knownKcal > 0 && coverageShare >= rules.minCoverageShare;

  if (!known) {
    return { id, maxPoints, coverageShare, known: false, earnedPoints: null, value: null };
  }

  const value = spec.metric(sumAmount, knownKcal);
  const earnedPoints = spec.ratio(value, rules.thresholds) * maxPoints;

  return { id, maxPoints, coverageShare, known: true, earnedPoints, value };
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
  if (componentId === 'protein') {
    return false;
  }

  if (componentId === 'micros') {
    const present = CORE_MICRO_KEYS.filter((key) => entry.micros[key] !== undefined).length;

    return present < CORE_MICRO_KEYS.length / 2;
  }

  return NUTRIENT_SPECS[componentId].amount(entry) === undefined;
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
  entries: readonly SanitizedDietEntry[],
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

  for (const entry of entries) {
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
      missingComponents: missingComponents.filter((id) => group.missing.has(id)),
    }));
}

function scoreSanitizedEntries(
  sanitizedEntries: readonly SanitizedDietEntry[],
  profile: DietQualityProfile,
  dayCount: number,
  rules: DietQualityRules
): DietQualityScoreSummary {
  let totalKcal = 0;
  const distinctDays = new Set<number>();

  for (const entry of sanitizedEntries) {
    if (entry.calories > 0) {
      totalKcal += entry.calories;
      distinctDays.add(entry.dayKey);
    }
  }

  const {
    component: microsComponent,
    micros,
    lowMicroCallouts,
  } = scoreMicrosComponent(sanitizedEntries, totalKcal, profile, dayCount, rules);

  const components: DietQualityComponentResult[] = [
    scoreNutrientComponent('fiber', sanitizedEntries, totalKcal, rules),
    microsComponent,
    scoreNutrientComponent('saturatedFat', sanitizedEntries, totalKcal, rules),
    scoreNutrientComponent('sodium', sanitizedEntries, totalKcal, rules),
    scoreNutrientComponent('sugar', sanitizedEntries, totalKcal, rules),
    scoreProteinComponent(sanitizedEntries, totalKcal, profile, dayCount, rules),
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
    topMissingFoods: computeTopMissingFoods(sanitizedEntries, missingComponents),
    lowMicroCallouts,
  };
}

export function scoreEntries(
  entries: readonly DietQualityFoodEntry[],
  profile: DietQualityProfile,
  dayCount: number,
  rules: DietQualityRules = nutritionRules.dietQuality
): DietQualityScoreSummary {
  const sanitized = entries.map(sanitizeDietEntry);
  return scoreSanitizedEntries(sanitized, profile, dayCount, rules);
}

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
