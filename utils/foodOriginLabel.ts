export type FoodOriginLabelKey =
  'foodSearch.builtInFoodLabel' | 'foodSearch.importedFoodLabel' | 'foodSearch.customFoodLabel';

const IMPORTED_SOURCES: readonly string[] = ['usda', 'cnf', 'openfood', 'musclog'];

export function foodOriginLabelKey(source: string | null | undefined): FoodOriginLabelKey {
  if (source === 'foundation') {
    return 'foodSearch.builtInFoodLabel';
  }

  if (source && IMPORTED_SOURCES.includes(source)) {
    return 'foodSearch.importedFoodLabel';
  }

  return 'foodSearch.customFoodLabel';
}
