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
  ageYears: number | null;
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
  micros?: MicrosData;
  fromSnapshotMicros?: boolean;
  currentFoodMicros?: MicrosData;
};

export type DietQualityMicroResult = {
  key: CoreMicroKey;
  unit: 'mg' | 'mcg';
  targetDisplay: number;
  targetGrams: number;
  coverageShare: number;
  known: boolean;
  dailyIntakeDisplay: number | null;
  adequacyRatio: number | null;
  cappedRatio: number | null;
};

export type DietQualityComponentResult = {
  id: DietQualityComponentId;
  maxPoints: number;
  coverageShare: number;
  known: boolean;
  earnedPoints: number | null;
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
  topOpportunity: DietQualityComponentId | null;
  missingComponents: DietQualityComponentId[];
  topMissingFoods: DietQualityMissingFood[];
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
