import type { FoodLabels } from '@/database/models/Food';

export type FoodDisplayQuality = {
  nutriScore?: string;
  ecoScore?: string;
  novaGroup?: number;
  labels?: FoodLabels;
};

export type FoodQualityRecord = {
  nutriscore?: string;
  ecoscore?: string;
  novaGroup?: number;
  labels?: FoodLabels;
};

export function foodRecordDisplayQuality(
  record: FoodQualityRecord | null | undefined
): FoodDisplayQuality | undefined {
  if (!record) {
    return undefined;
  }

  const quality: FoodDisplayQuality = {
    nutriScore: record.nutriscore || undefined,
    ecoScore: record.ecoscore || undefined,
    novaGroup: record.novaGroup ?? undefined,
    labels: record.labels ?? undefined,
  };

  const isEmpty =
    quality.nutriScore == null &&
    quality.ecoScore == null &&
    quality.novaGroup == null &&
    quality.labels == null;

  return isEmpty ? undefined : quality;
}

export function applyDisplayQualityToFoodRecord(
  record: FoodQualityRecord,
  quality: FoodDisplayQuality | undefined
): void {
  if (!quality) {
    return;
  }

  if (quality.nutriScore != null) {
    record.nutriscore = quality.nutriScore;
  }

  if (quality.ecoScore != null) {
    record.ecoscore = quality.ecoScore;
  }

  if (quality.novaGroup != null) {
    record.novaGroup = quality.novaGroup;
  }

  if (quality.labels != null) {
    record.labels = quality.labels;
  }
}
