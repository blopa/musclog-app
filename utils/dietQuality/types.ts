import type { FoodSource } from '@/constants/settings';
import type { MicrosData } from '@/database/models/Food';
import type { Gender } from '@/database/models/User';

export type CoreMicroKey =
  | 'potassium'
  | 'calcium'
  | 'iron'
  | 'magnesium'
  | 'zinc'
  | 'vitaminA'
  | 'vitaminC'
  | 'vitaminD'
  | 'vitaminE'
  | 'vitaminK'
  | 'vitaminB12'
  | 'folate';

export type DietQualityComponentId =
  'fiber' | 'micros' | 'saturatedFat' | 'sodium' | 'sugar' | 'protein';

export type DietQualityBand = 'strong' | 'solid' | 'moderate' | 'diversify';

export type DietQualityCoverageBadge = 'high' | 'partial';

export type DietQualityTrendDirection = 'up' | 'down' | 'similar';

export type DietQualityStatus = 'scored' | 'insufficient_days' | 'insufficient_coverage';

export type DietQualityProfile = {
  gender: Gender;
  /** Real age in whole years when the person entered a valid birthday; null when unset. */
  ageYears: number | null;
  /** Protein reference weight in kg (from `proteinReferenceWeightKg`), or null when no weight exists. */
  proteinReferenceWeightKg: number | null;
};

export type DietQualityFoodEntry = {
  dayKey: number;
  foodId?: string;
  foodName?: string;
  foodSource?: FoodSource | string | null;
  isAiGenerated?: boolean;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  /** Consumed micronutrients in GRAMS. Missing key = unknown. */
  micros?: MicrosData;
  /** True when `micros` came from `nutrition_logs.logged_micros_json` rather than `foods.micros_json`. */
  fromSnapshotMicros?: boolean;
  /** Current `foods.micros_json` (per 100g / serving) used to check whether a snapshot 0 is genuine. */
  currentFoodMicros?: MicrosData;
};

export type DietQualityMicroResult = {
  key: CoreMicroKey;
  unit: 'mg' | 'mcg';
  /** Daily reference target in `unit` (mg or mcg). */
  targetDisplay: number;
  /** Daily reference target in grams. */
  targetGrams: number;
  /** Share of total eligible-day calories from entries stating this micronutrient (0..1). */
  coverageShare: number;
  known: boolean;
  /** Scaled daily intake in `unit` (mg or mcg), null when unknown. */
  dailyIntakeDisplay: number | null;
  /** Uncapped ratio `scaledDaily / target`, null when unknown. */
  adequacyRatio: number | null;
  /** Capped ratio `min(microCapRatio, adequacyRatio)`, null when unknown. */
  cappedRatio: number | null;
};

export type DietQualityComponentResult = {
  id: DietQualityComponentId;
  maxPoints: number;
  /** Share of total eligible-day calories with known data for this component (0..1). */
  coverageShare: number;
  known: boolean;
  /** Points earned out of `maxPoints`, or null when unknown. */
  earnedPoints: number | null;
  /**
   * Achieved metric in the component's natural unit (null when unknown):
   * - fiber: g / 1,000 kcal
   * - micros: average capped adequacy % (0..100)
   * - saturatedFat: % of energy
   * - sodium: mg / 1,000 kcal
   * - sugar: % of energy
   * - protein: g / kg (or % of energy when `proteinBasis === 'percent_energy'`)
   */
  value: number | null;
  proteinBasis?: 'grams_per_kg' | 'percent_energy';
  microsTrackedCount?: number;
  microsTotalCount?: number;
};

export type DietQualityMissingFood = {
  foodId?: string;
  foodName: string;
  calories: number;
  missingComponents: DietQualityComponentId[];
};

export type DietQualityLowMicroCallout = {
  key: CoreMicroKey;
  adequacyPercent: number;
  dailyIntakeDisplay: number;
  targetDisplay: number;
  unit: 'mg' | 'mcg';
};

export type DietQualityScoreSummary = {
  status: DietQualityStatus;
  /** Headline score on 0..100 scale, null when status !== 'scored'. */
  score: number | null;
  band: DietQualityBand | null;
  coverageBadge: DietQualityCoverageBadge | null;
  earnedPoints: number;
  judgedPoints: number;
  totalPossiblePoints: number;
  eligibleDayCount: number;
  minEligibleDays: number;
  loggedDayCount: number;
  totalEligibleCalories: number;
  components: DietQualityComponentResult[];
  micros: DietQualityMicroResult[];
  /** Scored component losing the most points (when > 0.5 pts lost), else null. */
  topOpportunity: DietQualityComponentId | null;
  /** Components that could not be scored due to <70% energy coverage. */
  missingComponents: DietQualityComponentId[];
  /** Top logged foods (by calories) missing data for unscored components. */
  topMissingFoods: DietQualityMissingFood[];
  /** Tracked micronutrients averaging below `lowNutrientAlertShare` of target. */
  lowMicroCallouts: DietQualityLowMicroCallout[];
};

export type DietQualityTrend = {
  previousScore: number;
  delta: number;
  direction: DietQualityTrendDirection;
};

export type DietQualityWeeklyComparison = {
  current: DietQualityScoreSummary;
  previous: DietQualityScoreSummary;
  trend: DietQualityTrend | null;
};
