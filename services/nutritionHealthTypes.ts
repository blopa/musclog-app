export type NutritionHealthWriteResult =
  { status: 'written'; externalId: string } | { status: 'not-written' };

export const NOT_WRITTEN: NutritionHealthWriteResult = { status: 'not-written' };
