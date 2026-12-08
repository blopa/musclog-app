import { cnfNutritionFromValues } from './cnfNutrients';
import type { CnfCatalogue, CnfFood, CnfLanguage, CnfMeasureOption, CnfProduct } from './cnfTypes';

export function cnfLanguageFor(appLanguage: string | null | undefined): CnfLanguage {
  return appLanguage?.toLowerCase().startsWith('fr') ? 'fr' : 'en';
}

export function cnfFoodName(food: CnfFood, language: CnfLanguage): string {
  return (language === 'fr' ? food.nameFr : food.nameEn).trim() || food.nameEn;
}

export function cnfMeasureOptions(food: CnfFood, language: CnfLanguage): CnfMeasureOption[] {
  const seen = new Set<number>();
  const options: CnfMeasureOption[] = [];

  for (const [en, fr, grams] of food.measures) {
    if (seen.has(grams)) {
      continue;
    }

    seen.add(grams);
    options.push({ name: (language === 'fr' ? fr : en).trim() || en, gramWeight: grams });
  }

  return options;
}

export function cnfProductFor(
  catalogue: CnfCatalogue,
  food: CnfFood,
  language: CnfLanguage
): CnfProduct {
  const group = catalogue.groups.get(food.group);

  return {
    source: 'cnf',
    foodCode: food.code,
    name: cnfFoodName(food, language),
    groupName: (language === 'fr' ? group?.fr : group?.en) ?? '',
    comment: (language === 'fr' ? food.commentFr : food.commentEn).trim(),
    nutrition: cnfNutritionFromValues(food.values, catalogue.fields),
    measures: cnfMeasureOptions(food, language),
  };
}

export function isCnfProduct(value: unknown): value is CnfProduct {
  return (
    typeof value === 'object' &&
    value !== null &&
    (value as { source?: unknown }).source === 'cnf' &&
    typeof (value as { foodCode?: unknown }).foodCode === 'number'
  );
}
