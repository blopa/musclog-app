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

export type DietQualityCoverageBadge = 'high' | 'partial' | 'estimated';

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
} & (
  | { known: true; dailyIntakeDisplay: number; adequacyRatio: number; cappedRatio: number }
  | { known: false; dailyIntakeDisplay: null; adequacyRatio: null; cappedRatio: null }
);

export type DietQualityComponentResult = {
  maxPoints: number;
  coverageShare: number;
} & (
  | { known: true; earnedPoints: number; value: number }
  | { known: false; earnedPoints: null; value: null }
) &
  (
    | { id: Exclude<DietQualityComponentId, 'micros' | 'protein'> }
    | { id: 'micros'; microsTrackedCount: number; microsTotalCount: number }
    | { id: 'protein'; proteinBasis: 'grams_per_kg' | 'percent_energy' }
  );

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

type DietQualitySummaryDetails = {
  earnedPoints: number;
  judgedPoints: number;
  totalPossiblePoints: number;
  eligibleDayCount: number;
  minEligibleDays: number;
  loggedDayCount: number;
  totalEligibleCalories: number;
  aiEstimatedShare: number;
  includesAiEstimates: boolean;
  components: DietQualityComponentResult[];
  micros: DietQualityMicroResult[];
  topOpportunity: DietQualityComponentId | null;
  missingComponents: DietQualityComponentId[];
  topMissingFoods: DietQualityMissingFood[];
  lowMicroCallouts: DietQualityLowMicroCallout[];
};

export type DietQualityScoredSummary = DietQualitySummaryDetails & {
  status: 'scored';
  score: number;
  band: DietQualityBand;
  coverageBadge: DietQualityCoverageBadge;
};

export type DietQualityScoreSummary =
  | DietQualityScoredSummary
  | (DietQualitySummaryDetails & {
      status: Exclude<DietQualityStatus, 'scored'>;
      score: null;
      band: null;
      coverageBadge: null;
    });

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
