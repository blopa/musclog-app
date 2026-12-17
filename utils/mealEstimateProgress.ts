export type MealEstimateProgress =
  | { step: 'reading'; photo: boolean; photoCount?: number }
  | { step: 'observing'; photo: boolean; photoCount?: number }
  | { step: 'identifying'; index: number; count: number }
  | { step: 'listing' }
  | { step: 'matching' }
  | { step: 'estimating'; count: number; matched: number }
  | { step: 'rechecking'; count: number }
  | { step: 'reviewing' }
  | { step: 'comparing'; count: number };

export type MealEstimateProgressListener = (progress: MealEstimateProgress) => void;

export const MEAL_ESTIMATE_PROGRESS_KEYS = {
  reading: 'food.aiProgress.reading',
  readingPhoto: 'food.aiProgress.readingPhoto',
  readingPhotos: 'food.aiProgress.readingPhotos',
  observing: 'food.aiProgress.observing',
  observingPhoto: 'food.aiProgress.observingPhoto',
  observingPhotos: 'food.aiProgress.observingPhotos',
  identifyingPhoto: 'food.aiProgress.identifyingPhoto',
  listing: 'food.aiProgress.listing',
  matching: 'food.aiProgress.matching',
  estimating: 'food.aiProgress.estimating',
  estimatingWithMatches: 'food.aiProgress.estimatingWithMatches',
  rechecking: 'food.aiProgress.rechecking',
  reviewing: 'food.aiProgress.reviewing',
  comparing: 'food.aiProgress.comparing',
} as const;

export type MealEstimateProgressLine = {
  key: (typeof MEAL_ESTIMATE_PROGRESS_KEYS)[keyof typeof MEAL_ESTIMATE_PROGRESS_KEYS];
  options?: { count: number; matched?: number; index?: number };
};

export function appendProgressLine(
  lines: readonly MealEstimateProgressLine[],
  line: MealEstimateProgressLine
): MealEstimateProgressLine[] {
  const previous = lines.at(-1);

  return [...(previous?.key === line.key ? lines.slice(0, -1) : lines), line];
}

export function mealEstimateProgressLine(progress: MealEstimateProgress): MealEstimateProgressLine {
  switch (progress.step) {
    case 'reading':
      if (progress.photo && (progress.photoCount ?? 1) > 1) {
        return {
          key: MEAL_ESTIMATE_PROGRESS_KEYS.readingPhotos,
          options: { count: progress.photoCount ?? 1 },
        };
      }

      return {
        key: progress.photo
          ? MEAL_ESTIMATE_PROGRESS_KEYS.readingPhoto
          : MEAL_ESTIMATE_PROGRESS_KEYS.reading,
      };
    case 'observing':
      if (progress.photo && (progress.photoCount ?? 1) > 1) {
        return {
          key: MEAL_ESTIMATE_PROGRESS_KEYS.observingPhotos,
          options: { count: progress.photoCount ?? 1 },
        };
      }

      return {
        key: progress.photo
          ? MEAL_ESTIMATE_PROGRESS_KEYS.observingPhoto
          : MEAL_ESTIMATE_PROGRESS_KEYS.observing,
      };
    case 'listing':
      return { key: MEAL_ESTIMATE_PROGRESS_KEYS.listing };
    case 'matching':
      return { key: MEAL_ESTIMATE_PROGRESS_KEYS.matching };
    case 'identifying':
      return {
        key: MEAL_ESTIMATE_PROGRESS_KEYS.identifyingPhoto,
        options: { count: progress.count, index: progress.index },
      };
    case 'estimating':
      return progress.matched > 0
        ? {
            key: MEAL_ESTIMATE_PROGRESS_KEYS.estimatingWithMatches,
            options: { count: progress.count, matched: progress.matched },
          }
        : { key: MEAL_ESTIMATE_PROGRESS_KEYS.estimating, options: { count: progress.count } };
    case 'rechecking':
      return { key: MEAL_ESTIMATE_PROGRESS_KEYS.rechecking, options: { count: progress.count } };
    case 'reviewing':
      return { key: MEAL_ESTIMATE_PROGRESS_KEYS.reviewing };
    case 'comparing':
      return { key: MEAL_ESTIMATE_PROGRESS_KEYS.comparing, options: { count: progress.count } };
  }
}
