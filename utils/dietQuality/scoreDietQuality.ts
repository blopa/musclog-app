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
  aiEstimatedShare: number,
  rules: DietQualityRules
): DietQualityCoverageBadge {
  if (judgedPoints < rules.highCoveragePoints) {
    return 'partial';
  }

  return aiEstimatedShare > rules.aiEstimates.highCoverageMaxShare ? 'estimated' : 'high';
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

function sumOverStated(
  entries: readonly SanitizedDietEntry[],
  pick: (entry: SanitizedDietEntry) => number | undefined,
  totalKcal: number,
  rules: DietQualityRules
): { sum: number; statedKcal: number; coverageShare: number; isCovered: boolean } {
  let sum = 0;
  let statedKcal = 0;

  for (const entry of entries) {
    const amount = pick(entry);
    if (amount !== undefined) {
      sum += amount;
      statedKcal += entry.calories;
    }
  }

  const coverageShare = totalKcal > 0 ? statedKcal / totalKcal : 0;
  const isCovered = totalKcal > 0 && statedKcal > 0 && coverageShare >= rules.minCoverageShare;

  return { sum, statedKcal, coverageShare, isCovered };
}

function scoreNutrientComponent(
  id: NutrientComponentId,
  entries: readonly SanitizedDietEntry[],
  totalKcal: number,
  rules: DietQualityRules
): DietQualityComponentResult {
  const spec = NUTRIENT_SPECS[id];
  const maxPoints = rules.weights[id];
  const { sum, statedKcal, coverageShare, isCovered } = sumOverStated(
    entries,
    spec.amount,
    totalKcal,
    rules
  );

  if (!isCovered) {
    return { id, maxPoints, coverageShare, known: false, earnedPoints: null, value: null };
  }

  const value = spec.metric(sum, statedKcal);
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

  const micros = CORE_MICRO_KEYS.map((key): DietQualityMicroResult => {
    const meta = MICRO_UNIT_META[key];
    const { targetDisplay, targetGrams } = targets[key];
    const { sum, statedKcal, coverageShare, isCovered } = sumOverStated(
      activeEntries,
      (entry) => entry.micros[key],
      totalKcal,
      rules
    );
    const described = { key, unit: meta.unit, targetDisplay, targetGrams, coverageShare };

    if (!isCovered || dayCount <= 0) {
      return {
        ...described,
        known: false,
        dailyIntakeDisplay: null,
        adequacyRatio: null,
        cappedRatio: null,
      };
    }

    const scaledDailyG = (sum / dayCount) * (totalKcal / statedKcal);
    const adequacyRatio = scaledDailyG / targetGrams;

    return {
      ...described,
      known: true,
      dailyIntakeDisplay: scaledDailyG / meta.gramsPerUnit,
      adequacyRatio,
      cappedRatio: Math.min(rules.microCapRatio, Math.max(0, adequacyRatio)),
    };
  });

  const knownMicros = micros.filter((micro) => micro.known);
  const microsTrackedCount = knownMicros.length;
  const microsTotalCount = CORE_MICRO_KEYS.length;

  const lowMicroCallouts: DietQualityLowMicroCallout[] = knownMicros
    .filter((micro) => micro.adequacyRatio < rules.lowNutrientAlertShare)
    .sort((a, b) => a.adequacyRatio - b.adequacyRatio)
    .map((micro) => ({
      key: micro.key,
      adequacyPercent: Math.round(micro.adequacyRatio * 100),
      dailyIntakeDisplay: micro.dailyIntakeDisplay,
      targetDisplay: micro.targetDisplay,
      unit: micro.unit,
    }));

  const described = {
    id: 'micros' as const,
    maxPoints: rules.weights.micros,
    coverageShare: microsTrackedCount / microsTotalCount,
    microsTrackedCount,
    microsTotalCount,
  };

  if (microsTrackedCount < rules.minMicrosTracked) {
    return {
      component: { ...described, known: false, earnedPoints: null, value: null },
      micros,
      lowMicroCallouts,
    };
  }

  const meanCapped =
    knownMicros.reduce((sum, micro) => sum + micro.cappedRatio, 0) / microsTrackedCount;

  return {
    component: {
      ...described,
      known: true,
      earnedPoints: meanCapped * described.maxPoints,
      value: meanCapped * 100,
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
  components: readonly DietQualityComponentResult[],
  rules: DietQualityRules
): DietQualityComponentId | null {
  let bestId: DietQualityComponentId | null = null;
  let maxLoss = rules.minOpportunityLossPoints;

  for (const component of components) {
    if (!component.known) {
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
  missingComponents: readonly DietQualityComponentId[],
  rules: DietQualityRules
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
    .slice(0, rules.topMissingFoodsLimit)
    .map((group) => ({
      foodId: group.foodId,
      foodName: group.foodName,
      calories: group.calories,
      missingComponents: missingComponents.filter((id) => group.missing.has(id)),
    }));
}

function scorePooledEntries(
  pooledEntries: readonly SanitizedDietEntry[],
  profile: DietQualityProfile,
  dayCount: number,
  rules: DietQualityRules
) {
  const totalKcal = pooledEntries.reduce((sum, entry) => sum + Math.max(0, entry.calories), 0);
  const aiKcal = pooledEntries.reduce(
    (sum, entry) => sum + (entry.isAiGenerated ? Math.max(0, entry.calories) : 0),
    0
  );
  const aiEstimatedShare = totalKcal > 0 ? aiKcal / totalKcal : 0;
  const {
    component: microsComponent,
    micros,
    lowMicroCallouts,
  } = scoreMicrosComponent(pooledEntries, totalKcal, profile, dayCount, rules);

  const components: DietQualityComponentResult[] = [
    scoreNutrientComponent('fiber', pooledEntries, totalKcal, rules),
    microsComponent,
    scoreNutrientComponent('saturatedFat', pooledEntries, totalKcal, rules),
    scoreNutrientComponent('sodium', pooledEntries, totalKcal, rules),
    scoreNutrientComponent('sugar', pooledEntries, totalKcal, rules),
    scoreProteinComponent(pooledEntries, totalKcal, profile, dayCount, rules),
  ];

  let judgedPoints = 0;
  let earnedPoints = 0;
  for (const component of components) {
    if (component.known) {
      judgedPoints += component.maxPoints;
      earnedPoints += component.earnedPoints;
    }
  }

  const missingComponents = components
    .filter((component) => !component.known)
    .map((component) => component.id);

  return {
    earnedPoints,
    judgedPoints,
    totalPossiblePoints: 100,
    totalEligibleCalories: totalKcal,
    aiEstimatedShare,
    includesAiEstimates: aiEstimatedShare > 0 && aiEstimatedShare >= rules.aiEstimates.noticeShare,
    components,
    micros,
    topOpportunity: computeTopOpportunity(components, rules),
    missingComponents,
    topMissingFoods: computeTopMissingFoods(pooledEntries, missingComponents, rules),
    lowMicroCallouts,
  };
}

export function evaluateDietQualityWindow(
  entries: readonly DietQualityFoodEntry[],
  windowDayKeys: readonly number[],
  profile: DietQualityProfile,
  rules: DietQualityRules = nutritionRules.dietQuality
): DietQualityScoreSummary {
  const windowSet = new Set(windowDayKeys);
  const sanitizedWindow = entries
    .filter((entry) => windowSet.has(entry.dayKey))
    .map(sanitizeDietEntry);

  const dayCalories = new Map<number, number>();
  for (const entry of sanitizedWindow) {
    if (entry.calories > 0) {
      dayCalories.set(entry.dayKey, (dayCalories.get(entry.dayKey) ?? 0) + entry.calories);
    }
  }

  const eligibleDayKeys = new Set(
    [...dayCalories].flatMap(([dayKey, total]) => (total >= rules.minDayCalories ? [dayKey] : []))
  );
  const loggedDayCount = dayCalories.size;
  const eligibleDayCount = eligibleDayKeys.size;
  const scores = scorePooledEntries(
    eligibleDayCount > 0
      ? sanitizedWindow.filter((entry) => eligibleDayKeys.has(entry.dayKey))
      : sanitizedWindow,
    profile,
    eligibleDayCount || loggedDayCount,
    rules
  );

  const summary = {
    ...scores,
    eligibleDayCount,
    loggedDayCount,
    minEligibleDays: rules.minEligibleDays,
  };
  const unscored = { score: null, band: null, coverageBadge: null };

  if (eligibleDayCount < rules.minEligibleDays) {
    return { ...summary, ...unscored, status: 'insufficient_days' };
  }

  if (scores.judgedPoints < rules.minJudgedPoints) {
    return { ...summary, ...unscored, status: 'insufficient_coverage' };
  }

  const score = Math.min(100, Math.max(0, (scores.earnedPoints / scores.judgedPoints) * 100));

  return {
    ...summary,
    status: 'scored',
    score,
    band: resolveBand(score, rules),
    coverageBadge: resolveCoverageBadge(scores.judgedPoints, scores.aiEstimatedShare, rules),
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

  if (current.status === 'scored' && previous.status === 'scored') {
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
